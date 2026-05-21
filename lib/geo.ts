import type { RoutePoint } from "./types";

const R = 6371000;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function toDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

/** Haversine distance in meters between two WGS84 points. */
export function haversineMeters(a: RoutePoint, b: RoutePoint): number {
  const φ1 = toRad(a.lat);
  const φ2 = toRad(b.lat);
  const Δφ = toRad(b.lat - a.lat);
  const Δλ = toRad(b.lng - a.lng);
  const s =
    Math.sin(Δφ / 2) ** 2 +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

/** Initial bearing from a → b in degrees [0, 360). */
export function bearingDeg(a: RoutePoint, b: RoutePoint): number {
  const φ1 = toRad(a.lat);
  const φ2 = toRad(b.lat);
  const Δλ = toRad(b.lng - a.lng);
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x =
    Math.cos(φ1) * Math.sin(φ2) -
    Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  const θ = Math.atan2(y, x);
  return ((toDeg(θ) + 360) % 360);
}

export function cumulativeDistancesM(points: RoutePoint[]): number[] {
  const out: number[] = [0];
  for (let i = 1; i < points.length; i++) {
    out.push(out[i - 1]! + haversineMeters(points[i - 1]!, points[i]!));
  }
  return out;
}

export function totalRouteLengthM(points: RoutePoint[]): number {
  if (points.length < 2) return 0;
  return cumulativeDistancesM(points).at(-1) ?? 0;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Interpolate lat/lng/ele along the polyline at distance `atM` from start. */
export function interpolateAlongRoute(
  points: RoutePoint[],
  cumM: number[],
  atM: number,
): { lat: number; lng: number; eleM: number; bearingDeg: number } {
  if (points.length === 0) {
    throw new Error("Empty route");
  }
  if (points.length === 1) {
    return {
      lat: points[0]!.lat,
      lng: points[0]!.lng,
      eleM: points[0]!.eleM ?? 0,
      bearingDeg: 0,
    };
  }

  const clamped = Math.max(0, Math.min(atM, cumM.at(-1)!));
  let i = 1;
  while (i < cumM.length && cumM[i]! < clamped) i++;
  const i0 = Math.max(0, i - 1);
  const i1 = Math.min(points.length - 1, i0 + 1);
  const d0 = cumM[i0]!;
  const d1 = cumM[i1]!;
  const seg = Math.max(1e-6, d1 - d0);
  const t = (clamped - d0) / seg;
  const p0 = points[i0]!;
  const p1 = points[i1]!;
  const lat = lerp(p0.lat, p1.lat, t);
  const lng = lerp(p0.lng, p1.lng, t);
  const e0 = p0.eleM ?? 0;
  const e1 = p1.eleM ?? 0;
  const eleM = lerp(e0, e1, t);
  const forwardBearing = bearingDeg(p0, p1);
  return { lat, lng, eleM, bearingDeg: forwardBearing };
}
