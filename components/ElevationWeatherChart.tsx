"use client";

import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ChartRow } from "@/lib/types";

type Props = {
  data: ChartRow[];
};

export function ElevationWeatherChart({ data }: Props) {
  if (data.length === 0) return null;
  return (
    <div className="h-[340px] w-full min-w-0 sm:h-[400px]">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 12, right: 12, left: 0, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" className="stroke-zinc-200 dark:stroke-zinc-800" />
          <XAxis
            dataKey="distanceKm"
            tickFormatter={(v: number) => `${v.toFixed(0)}`}
            className="text-[11px]"
            label={{ value: "Distance (km)", position: "insideBottom", offset: -2 }}
          />
          <YAxis
            yAxisId="el"
            orientation="left"
            width={42}
            tickFormatter={(v: number) => `${Math.round(v)}`}
            className="text-[11px]"
            label={{ value: "Elev (m)", angle: -90, position: "insideLeft", offset: 10 }}
          />
          <YAxis
            yAxisId="temp"
            orientation="right"
            width={36}
            tickFormatter={(v: number) => `${v}`}
            className="text-[11px]"
            label={{ value: "°C", angle: 90, position: "insideRight", offset: 4 }}
          />
          <YAxis yAxisId="prob" orientation="right" hide domain={[0, 100]} />
          <YAxis yAxisId="wind" orientation="right" hide />
          <Tooltip
            contentStyle={{
              borderRadius: 8,
              border: "1px solid #e4e4e7",
            }}
            formatter={(value, name) => {
              const n = typeof value === "number" ? value : Number(value);
              const label = String(name);
              if (label === "precipProb") return [`${Math.round(n)}%`, "Rain probability"];
              if (label === "windSpeedKmh") return [`${Math.round(n)} km/h`, "Wind speed"];
              if (label === "temperatureC") return [`${n.toFixed(1)} °C`, "Temperature"];
              if (label === "elevationM") return [`${Math.round(n)} m`, "Elevation"];
              return [String(value ?? ""), label];
            }}
            labelFormatter={(label) => `${Number(label).toFixed(2)} km along route`}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Area
            yAxisId="el"
            type="monotone"
            dataKey="elevationM"
            name="Elevation (m)"
            fill="#94a3b8"
            stroke="#64748b"
            fillOpacity={0.35}
            isAnimationActive={false}
          />
          <Line
            yAxisId="temp"
            type="monotone"
            dataKey="temperatureC"
            name="Temperature (°C)"
            stroke="#f97316"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
          <Line
            yAxisId="prob"
            type="monotone"
            dataKey="precipProb"
            name="Rain prob. (%)"
            stroke="#3b82f6"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
          <Line
            yAxisId="wind"
            type="monotone"
            dataKey="windSpeedKmh"
            name="Wind (km/h)"
            stroke="#22c55e"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
