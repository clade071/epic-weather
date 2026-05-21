import { XMLParser } from "fast-xml-parser";
import type { ParsedRoute, RoutePoint } from "./types";

function num(v: unknown): number | undefined {
  if (v === undefined || v === null) return undefined;
  const n = typeof v === "string" ? Number.parseFloat(v) : Number(v);
  return Number.isFinite(n) ? n : undefined;
}

function text(node: unknown): string | undefined {
  if (node === undefined || node === null) return undefined;
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (typeof node === "object" && "#text" in (node as object)) {
    return String((node as { "#text": unknown })["#text"]);
  }
  return undefined;
}

function asArray<T>(v: T | T[] | undefined): T[] {
  if (v === undefined) return [];
  return Array.isArray(v) ? v : [v];
}

type Trkpt = {
  "@_lat"?: string | number;
  "@_lon"?: string | number;
  ele?: unknown;
  time?: unknown;
};

function trkptToPoint(pt: Trkpt): RoutePoint | null {
  const lat = num(pt["@_lat"]);
  const lng = num(pt["@_lon"]);
  if (lat === undefined || lng === undefined) return null;
  const eleRaw = text(pt.ele);
  const eleM = eleRaw !== undefined ? num(eleRaw) : undefined;
  const timeRaw = text(pt.time);
  return {
    lat,
    lng,
    eleM,
    time: timeRaw,
  };
}

function collectTrkpts(root: unknown): RoutePoint[] {
  const doc = root as Record<string, unknown>;
  const gpx = (doc.gpx ?? doc) as Record<string, unknown>;
  const trks = asArray(gpx.trk as Record<string, unknown> | undefined);
  const points: RoutePoint[] = [];

  for (const trk of trks) {
    const t = trk as Record<string, unknown>;
    const segs = asArray(t.trkseg as Record<string, unknown> | undefined);
    for (const seg of segs) {
      const s = seg as Record<string, unknown>;
      const pts = asArray(s.trkpt as Trkpt | undefined);
      for (const p of pts) {
        const rp = trkptToPoint(p);
        if (rp) points.push(rp);
      }
    }
  }

  if (points.length === 0) {
    const rtes = asArray(gpx.rte as Record<string, unknown> | undefined);
    for (const rte of rtes) {
      const r = rte as Record<string, unknown>;
      const pts = asArray(r.rtept as Trkpt | undefined);
      for (const p of pts) {
        const rp = trkptToPoint(p);
        if (rp) points.push(rp);
      }
    }
  }

  return points;
}

function routeName(root: unknown): string | undefined {
  const doc = root as Record<string, unknown>;
  const gpx = (doc.gpx ?? doc) as Record<string, unknown>;
  const trks = asArray(gpx.trk as Record<string, unknown> | undefined);
  for (const trk of trks) {
    const n = text((trk as Record<string, unknown>).name);
    if (n) return n;
  }
  const rtes = asArray(gpx.rte as Record<string, unknown> | undefined);
  for (const rte of rtes) {
    const n = text((rte as Record<string, unknown>).name);
    if (n) return n;
  }
  return undefined;
}

/**
 * Parse GPX XML into ordered route points (tracks first, else routes).
 * Elevation and timestamps are optional.
 */
export function parseGpx(xml: string): ParsedRoute {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
    trimValues: true,
    removeNSPrefix: true,
  });
  const root = parser.parse(xml);
  const points = collectTrkpts(root);
  if (points.length < 2) {
    throw new Error(
      "GPX must contain at least two track or route points with valid coordinates.",
    );
  }
  return { name: routeName(root), points };
}
