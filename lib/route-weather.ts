import { addMilliseconds } from "date-fns";
import type {
  BestDepartureRecommendation,
  ParsedRoute,
  RoutePoint,
  RouteSample,
  SegmentForecast,
} from "./types";
import { cumulativeDistancesM, interpolateAlongRoute, totalRouteLengthM } from "./geo";
import { fetchHourlyAtMany, fetchHourlySeries, pickHourlySliceAt } from "./open-meteo";
import { windRelativeToRoute } from "./wind";

const DEFAULT_SAMPLE_KM = 10;

function passageTime(
  departure: Date,
  distanceKm: number,
  speedKmh: number,
): Date {
  const hours = distanceKm / Math.max(speedKmh, 0.1);
  return addMilliseconds(departure, hours * 3600 * 1000);
}

/** Build sample distances: start, then every ~intervalKm until end. */
export function buildSampleDistancesKm(
  totalKm: number,
  intervalKm: number = DEFAULT_SAMPLE_KM,
): number[] {
  if (totalKm <= 0) return [0];
  const out: number[] = [0];
  let d = intervalKm;
  while (d < totalKm - 1e-6) {
    out.push(d);
    d += intervalKm;
  }
  const last = totalKm;
  if (out[out.length - 1]! < last - 1e-3) {
    out.push(last);
  } else {
    out[out.length - 1] = last;
  }
  return out;
}

export function buildRouteSamples(
  route: ParsedRoute,
  departure: Date,
  speedKmh: number,
  intervalKm: number = DEFAULT_SAMPLE_KM,
): RouteSample[] {
  const pts = route.points;
  const cum = cumulativeDistancesM(pts);
  const totalM = cum.at(-1)!;
  const totalKm = totalM / 1000;
  const distsKm = buildSampleDistancesKm(totalKm, intervalKm);
  return distsKm.map((km) => {
    const atM = km * 1000;
    const { lat, lng, eleM, bearingDeg } = interpolateAlongRoute(pts, cum, atM);
    return {
      distanceKm: km,
      passageTime: passageTime(departure, km, speedKmh),
      lat,
      lng,
      eleM,
      bearingDeg,
    };
  });
}

/** Linear interpolation of numeric series by distance. */
export function interpolateByDistance(
  xs: number[],
  ys: number[],
  xq: number,
): number {
  if (xs.length === 0) return 0;
  if (xs.length === 1) return ys[0]!;
  if (xq <= xs[0]!) return ys[0]!;
  if (xq >= xs.at(-1)!) return ys.at(-1)!;
  let i = 1;
  while (i < xs.length && xs[i]! < xq) i++;
  const x0 = xs[i - 1]!;
  const x1 = xs[i]!;
  const y0 = ys[i - 1]!;
  const y1 = ys[i]!;
  const t = (xq - x0) / Math.max(1e-9, x1 - x0);
  return y0 + (y1 - y0) * t;
}

export async function buildSegmentForecasts(
  route: ParsedRoute,
  departure: Date,
  speedKmh: number,
  intervalKm: number = DEFAULT_SAMPLE_KM,
): Promise<SegmentForecast[]> {
  const samples = buildRouteSamples(route, departure, speedKmh, intervalKm);
  const hourly = await fetchHourlyAtMany(
    samples.map((s) => ({ lat: s.lat, lng: s.lng, at: s.passageTime })),
  );
  return samples.map((s, i) => {
    const h = hourly[i]!;
    const windRelative = windRelativeToRoute(s.bearingDeg, h.windFromDeg);
    const prevKm = i === 0 ? 0 : samples[i - 1]!.distanceKm;
    return {
      ...s,
      ...h,
      windRelative,
      segmentStartKm: prevKm,
      segmentEndKm: s.distanceKm,
    };
  });
}

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
}

function departureAtHour(day: Date, hour: number): Date {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, 0, 0, 0);
}

function comfortPenaltyCelsius(tempC: number): number {
  if (tempC < 6) return (6 - tempC) * 1.8;
  if (tempC > 26) return (tempC - 26) * 1.4;
  return 0;
}

function scoreConditions(input: {
  precipProbability: number;
  precipMm: number;
  windSpeedKmh: number;
  windRelative: "tailwind" | "headwind" | "crosswind";
  temperatureC: number;
}): number {
  const rainPenalty = input.precipProbability * 0.55 + input.precipMm * 26;
  const baseWindPenalty = input.windSpeedKmh * 0.2;
  const directionalPenalty =
    input.windRelative === "headwind"
      ? input.windSpeedKmh * 0.42
      : input.windRelative === "crosswind"
        ? input.windSpeedKmh * 0.21
        : -input.windSpeedKmh * 0.15;
  const tempPenalty = comfortPenaltyCelsius(input.temperatureC);
  return rainPenalty + baseWindPenalty + directionalPenalty + tempPenalty;
}

export async function findBestDepartureForDay(
  route: ParsedRoute,
  day: Date,
  speedKmh: number,
): Promise<BestDepartureRecommendation> {
  const safeSpeed = Math.max(1, speedKmh);
  // Coarser sampling than full forecast to keep "Best choice" responsive.
  const spatialSamples = buildRouteSamples(route, startOfLocalDay(day), safeSpeed, 20);
  const hourlySeries = await Promise.all(
    spatialSamples.map((s) => fetchHourlySeries(s.lat, s.lng)),
  );

  let best: BestDepartureRecommendation | null = null;
  const dayStart = startOfLocalDay(day);
  for (let hour = 6; hour <= 13; hour++) {
    const departure = departureAtHour(dayStart, hour);
    let totalScore = 0;
    let sumTemp = 0;
    let sumRain = 0;
    let sumWind = 0;
    let head = 0;
    let tail = 0;
    let cross = 0;

    for (let i = 0; i < spatialSamples.length; i++) {
      const s = spatialSamples[i]!;
      const timeAtPoint = passageTime(departure, s.distanceKm, safeSpeed);
      const wx = pickHourlySliceAt(hourlySeries[i]!, timeAtPoint);
      const rel = windRelativeToRoute(s.bearingDeg, wx.windFromDeg);
      totalScore += scoreConditions({
        precipProbability: wx.precipitationProbability,
        precipMm: wx.precipitationMm,
        windSpeedKmh: wx.windSpeedKmh,
        windRelative: rel,
        temperatureC: wx.temperatureC,
      });
      sumTemp += wx.temperatureC;
      sumRain += wx.precipitationProbability;
      sumWind += wx.windSpeedKmh;
      if (rel === "headwind") head++;
      else if (rel === "tailwind") tail++;
      else cross++;
    }

    const n = Math.max(1, spatialSamples.length);
    const candidate: BestDepartureRecommendation = {
      departure,
      score: totalScore / n,
      averageTemperatureC: sumTemp / n,
      averageRainProbability: sumRain / n,
      averageWindSpeedKmh: sumWind / n,
      headwindShare: head / n,
      tailwindShare: tail / n,
      crosswindShare: cross / n,
    };
    if (!best || candidate.score < best.score) {
      best = candidate;
    }
  }

  if (!best) {
    throw new Error("Unable to evaluate best departure for the selected day.");
  }
  return best;
}

export function elevationProfileForChart(
  points: RoutePoint[],
  maxPoints: number,
): { distanceKm: number; elevationM: number }[] {
  const cum = cumulativeDistancesM(points);
  const thinIdx: number[] = [];
  const n = points.length;
  if (n <= maxPoints) {
    for (let i = 0; i < n; i++) thinIdx.push(i);
  } else {
    const step = (n - 1) / (maxPoints - 1);
    for (let k = 0; k < maxPoints; k++) {
      thinIdx.push(Math.round(k * step));
    }
  }
  return thinIdx.map((i) => ({
    distanceKm: cum[i]! / 1000,
    elevationM: points[i]!.eleM ?? 0,
  }));
}

export function mergeChartRows(
  profile: { distanceKm: number; elevationM: number }[],
  segments: SegmentForecast[],
): {
  distanceKm: number;
  elevationM: number;
  temperatureC: number;
  precipProb: number;
  windSpeedKmh: number;
}[] {
  if (segments.length === 0) return [];
  const sx = segments.map((s) => s.distanceKm);
  const temp = segments.map((s) => s.temperatureC);
  const pp = segments.map((s) => s.precipitationProbability);
  const ws = segments.map((s) => s.windSpeedKmh);
  return profile.map((p) => ({
    distanceKm: p.distanceKm,
    elevationM: p.elevationM,
    temperatureC: interpolateByDistance(sx, temp, p.distanceKm),
    precipProb: interpolateByDistance(sx, pp, p.distanceKm),
    windSpeedKmh: interpolateByDistance(sx, ws, p.distanceKm),
  }));
}

export { totalRouteLengthM };
