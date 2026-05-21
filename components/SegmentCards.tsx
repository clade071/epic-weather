"use client";

import { format } from "date-fns";
import type { SegmentForecast } from "@/lib/types";
import { windRelativeLabel } from "@/lib/wind";
import { WindArrow } from "./WindArrow";

function segmentIcon(s: SegmentForecast): string {
  if (s.precipitationProbability >= 55 || s.precipitationMm >= 0.4) return "🌧️";
  if (s.precipitationProbability >= 30) return "🌥️";
  if (s.windSpeedKmh >= 40) return "💨";
  if (s.precipitationProbability >= 12) return "☁️";
  return "☀️";
}

type Props = {
  segments: SegmentForecast[];
};

export function SegmentCards({ segments }: Props) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {segments.map((s, i) => (
        <li
          key={`${s.segmentStartKm}-${s.segmentEndKm}-${i}`}
          className="flex gap-3 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-950"
        >
          <div className="flex shrink-0 flex-col items-center justify-center text-3xl" aria-hidden>
            {segmentIcon(s)}
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {i === 0 && s.segmentEndKm < 0.001
                ? "Route start (0 km)"
                : `${s.segmentStartKm.toFixed(1)}–${s.segmentEndKm.toFixed(1)} km`}
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              ETA {format(s.passageTime, "MMM d, HH:mm")}
            </p>
            <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
              {windRelativeLabel(s.windRelative)}
            </p>
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-zinc-600 dark:text-zinc-300">
              <span>{s.temperatureC.toFixed(0)} °C</span>
              <span>Feels {s.apparentTemperatureC.toFixed(0)} °C</span>
              <span>Rain {Math.round(s.precipitationProbability)}%</span>
              <span>Wind {Math.round(s.windSpeedKmh)} km/h</span>
            </div>
          </div>
          <WindArrow
            windFromDeg={s.windFromDeg}
            routeBearingDeg={s.bearingDeg}
            className="h-20 w-20 shrink-0 text-zinc-900 dark:text-zinc-100"
          />
        </li>
      ))}
    </ul>
  );
}
