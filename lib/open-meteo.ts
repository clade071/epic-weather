import type { HourlyWeatherSlice } from "./types";

const BASE =
  "https://api.open-meteo.com/v1/forecast" as const;

export type OpenMeteoHourly = {
  time: string[];
  temperature_2m: number[];
  apparent_temperature: number[];
  precipitation_probability: (number | null)[];
  precipitation: (number | null)[];
  windspeed_10m: number[];
  winddirection_10m: (number | null)[];
};

type ForecastResponse = {
  hourly?: OpenMeteoHourly;
  error?: boolean;
  reason?: string;
};

async function fetchForecastHourly(lat: number, lng: number): Promise<OpenMeteoHourly> {
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lng),
    hourly: [
      "temperature_2m",
      "apparent_temperature",
      "precipitation_probability",
      "precipitation",
      "windspeed_10m",
      "winddirection_10m",
    ].join(","),
    timezone: "auto",
  });
  const url = `${BASE}?${params.toString()}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Open-Meteo HTTP ${res.status}`);
  }
  const data = (await res.json()) as ForecastResponse;
  if (data.error) {
    throw new Error(data.reason ?? "Open-Meteo error");
  }
  const h = data.hourly;
  if (!h?.time?.length) {
    throw new Error("Open-Meteo returned no hourly data");
  }
  return h;
}

function nearestHourlyIndex(times: string[], target: Date): number {
  const t = target.getTime();
  let best = 0;
  let bestDelta = Infinity;
  for (let i = 0; i < times.length; i++) {
    const ti = new Date(times[i]!).getTime();
    const d = Math.abs(ti - t);
    if (d < bestDelta) {
      bestDelta = d;
      best = i;
    }
  }
  return best;
}

function numOr(
  arr: (number | null | undefined)[] | undefined,
  i: number,
  fallback: number,
): number {
  const v = arr?.[i];
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}

/**
 * Fetch hourly forecast for a coordinate and pick the hour closest to `at`.
 */
export async function fetchHourlyAt(
  lat: number,
  lng: number,
  at: Date,
): Promise<HourlyWeatherSlice> {
  const h = await fetchForecastHourly(lat, lng);
  const idx = nearestHourlyIndex(h.time, at);
  return {
    temperatureC: h.temperature_2m[idx] ?? 0,
    apparentTemperatureC: h.apparent_temperature[idx] ?? 0,
    precipitationProbability: numOr(h.precipitation_probability, idx, 0),
    precipitationMm: numOr(h.precipitation, idx, 0),
    windSpeedKmh: h.windspeed_10m[idx] ?? 0,
    windFromDeg: numOr(h.winddirection_10m, idx, 0),
  };
}

export async function fetchHourlySeries(lat: number, lng: number): Promise<OpenMeteoHourly> {
  return fetchForecastHourly(lat, lng);
}

export function pickHourlySliceAt(hourly: OpenMeteoHourly, at: Date): HourlyWeatherSlice {
  const idx = nearestHourlyIndex(hourly.time, at);
  return {
    temperatureC: hourly.temperature_2m[idx] ?? 0,
    apparentTemperatureC: hourly.apparent_temperature[idx] ?? 0,
    precipitationProbability: numOr(hourly.precipitation_probability, idx, 0),
    precipitationMm: numOr(hourly.precipitation, idx, 0),
    windSpeedKmh: hourly.windspeed_10m[idx] ?? 0,
    windFromDeg: numOr(hourly.winddirection_10m, idx, 0),
  };
}

const BATCH = 4;
const BATCH_GAP_MS = 150;

export async function fetchHourlyAtMany(
  requests: { lat: number; lng: number; at: Date }[],
): Promise<HourlyWeatherSlice[]> {
  const out: HourlyWeatherSlice[] = [];
  for (let i = 0; i < requests.length; i += BATCH) {
    const chunk = requests.slice(i, i + BATCH);
    const part = await Promise.all(
      chunk.map((r) => fetchHourlyAt(r.lat, r.lng, r.at)),
    );
    out.push(...part);
    if (i + BATCH < requests.length) {
      await new Promise((r) => setTimeout(r, BATCH_GAP_MS));
    }
  }
  return out;
}
