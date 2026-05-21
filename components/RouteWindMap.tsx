"use client";

import { useMemo } from "react";
import L from "leaflet";
import { format } from "date-fns";
import { MapContainer, Marker, Polyline, Popup, TileLayer } from "react-leaflet";
import type { ParsedRoute, SegmentForecast } from "@/lib/types";
import { windRelativeLabel } from "@/lib/wind";

import "leaflet/dist/leaflet.css";

const OSM_ATTR =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

const MAX_POLYLINE_PTS = 2500;

function polylinePositions(route: ParsedRoute): [number, number][] {
  const pts = route.points;
  if (pts.length <= MAX_POLYLINE_PTS) {
    return pts.map((p) => [p.lat, p.lng] as [number, number]);
  }
  const out: [number, number][] = [];
  const step = (pts.length - 1) / (MAX_POLYLINE_PTS - 1);
  for (let k = 0; k < MAX_POLYLINE_PTS; k++) {
    const i = Math.round(k * step);
    const p = pts[i]!;
    out.push([p.lat, p.lng]);
  }
  return out;
}

function windColor(seg: SegmentForecast): string {
  switch (seg.windRelative) {
    case "headwind":
      return "#ea580c";
    case "tailwind":
      return "#16a34a";
    default:
      return "#2563eb";
  }
}

function windIcon(seg: SegmentForecast): L.DivIcon {
  const stroke = windColor(seg);
  const w = Math.round(seg.windFromDeg);
  const svg = `
    <div style="width:44px;height:44px;display:flex;align-items:center;justify-content:center;">
      <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true" style="overflow:visible">
        <g transform="rotate(${w} 22 22)">
          <line x1="22" y1="22" x2="22" y2="7" stroke="${stroke}" stroke-width="3.5" stroke-linecap="round" />
          <polygon points="22,4 16.5,12 27.5,12" fill="${stroke}" />
        </g>
        <circle cx="22" cy="22" r="5" fill="white" stroke="${stroke}" stroke-width="2" opacity="0.95" />
      </svg>
    </div>
  `;
  return L.divIcon({
    className: "route-wind-div-icon",
    html: svg,
    iconSize: [44, 44],
    iconAnchor: [22, 22],
    popupAnchor: [0, -18],
  });
}

type Props = {
  route: ParsedRoute;
  segments: SegmentForecast[];
};

export default function RouteWindMap({ route, segments }: Props) {
  const positions = useMemo(() => polylinePositions(route), [route]);
  const bounds = useMemo(() => {
    if (positions.length === 0) return null;
    return L.latLngBounds(positions);
  }, [positions]);

  const icons = useMemo(() => {
    return segments.map((s) => windIcon(s));
  }, [segments]);

  if (!bounds || positions.length === 0) {
    return (
      <div className="flex h-[420px] w-full items-center justify-center rounded-xl bg-zinc-100 text-sm text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400">
        Not enough points to draw the map.
      </div>
    );
  }

  return (
    <MapContainer
      bounds={bounds}
      boundsOptions={{ padding: [36, 36], maxZoom: 15 }}
      className="z-0 h-[min(55vh,520px)] min-h-[280px] w-full rounded-xl border border-zinc-200 dark:border-zinc-800"
      scrollWheelZoom
    >
      <TileLayer
        attribution={OSM_ATTR}
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <Polyline
        positions={positions}
        pathOptions={{
          color: "#0ea5e9",
          weight: 4,
          opacity: 0.85,
        }}
      />
      {segments.map((s, i) => (
        <Marker key={`${s.segmentEndKm}-${i}`} position={[s.lat, s.lng]} icon={icons[i]!}>
          <Popup>
            <div className="min-w-[180px] space-y-1 text-sm text-zinc-900">
              <p className="font-semibold">
                {i === 0 && s.segmentEndKm < 0.001
                  ? "Route start (0 km)"
                  : `${s.segmentStartKm.toFixed(1)}–${s.segmentEndKm.toFixed(1)} km`}
              </p>
              <p className="text-xs text-zinc-600">
                {format(s.passageTime, "MMM d, HH:mm")}
              </p>
              <p className="text-xs">{windRelativeLabel(s.windRelative)}</p>
              <p className="text-xs">
                Wind from <strong>{Math.round(s.windFromDeg)}°</strong> ·{" "}
                {Math.round(s.windSpeedKmh)} km/h
              </p>
              <p className="text-xs">
                Route bearing {Math.round(s.bearingDeg)}° · {s.temperatureC.toFixed(0)} °C · rain{" "}
                {Math.round(s.precipitationProbability)}%
              </p>
            </div>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
