"use client";

import dynamic from "next/dynamic";
import { useCallback, useMemo, useState } from "react";
import { format } from "date-fns";
import { ElevationWeatherChart } from "./ElevationWeatherChart";
import { SegmentCards } from "./SegmentCards";
import { parseGpx } from "@/lib/gpx";
import {
  buildSegmentForecasts,
  elevationProfileForChart,
  findBestDepartureForDay,
  mergeChartRows,
  totalRouteLengthM,
} from "@/lib/route-weather";
import type {
  BestDepartureRecommendation,
  ChartRow,
  ParsedRoute,
  SegmentForecast,
} from "@/lib/types";

const RouteWindMap = dynamic(() => import("./RouteWindMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[min(55vh,520px)] min-h-[280px] w-full items-center justify-center rounded-xl border border-dashed border-zinc-300 bg-zinc-50 text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900/60 dark:text-zinc-400">
      Loading map…
    </div>
  ),
});

type ResultTab = "forecast" | "map";

const DEFAULT_SPEED = 20;
const MAX_PROFILE_POINTS = 900;

function localDateTimeInputValue(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function CyclingForecastApp() {
  const [route, setRoute] = useState<ParsedRoute | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [departure, setDeparture] = useState(() => localDateTimeInputValue(new Date()));
  const [speed, setSpeed] = useState(String(DEFAULT_SPEED));
  const [segments, setSegments] = useState<SegmentForecast[] | null>(null);
  const [chartRows, setChartRows] = useState<ChartRow[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [resultTab, setResultTab] = useState<ResultTab>("forecast");
  const [pdfLoading, setPdfLoading] = useState(false);
  const [bestChoiceLoading, setBestChoiceLoading] = useState(false);
  const [bestChoice, setBestChoice] = useState<BestDepartureRecommendation | null>(null);

  const totalKm = useMemo(
    () => (route ? totalRouteLengthM(route.points) / 1000 : 0),
    [route],
  );

  const onFile = useCallback(async (file: File | null) => {
    if (!file) return;
    setError(null);
    setSegments(null);
    setChartRows(null);
    setBestChoice(null);
    setFileName(file.name);
    try {
      const text = await file.text();
      const parsed = parseGpx(text);
      setRoute(parsed);
    } catch (e) {
      setRoute(null);
      setFileName(null);
      setError(e instanceof Error ? e.message : "Could not parse GPX.");
    }
  }, []);

  const runForecast = useCallback(async () => {
    if (!route) {
      setError("Upload a GPX file first.");
      return;
    }
    const speedKmh = Number.parseFloat(speed);
    if (!Number.isFinite(speedKmh) || speedKmh <= 0) {
      setError("Average speed must be a positive number (km/h).");
      return;
    }
    const dep = new Date(departure);
    if (Number.isNaN(dep.getTime())) {
      setError("Pick a valid departure date and time.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const segs = await buildSegmentForecasts(route, dep, speedKmh, 10);
      const profile = elevationProfileForChart(route.points, MAX_PROFILE_POINTS);
      const rows = mergeChartRows(profile, segs);
      setSegments(segs);
      setChartRows(rows);
      setResultTab("forecast");
    } catch (e) {
      setSegments(null);
      setChartRows(null);
      setError(e instanceof Error ? e.message : "Forecast request failed.");
    } finally {
      setLoading(false);
    }
  }, [route, speed, departure]);

  const handleBestChoice = useCallback(async () => {
    if (!route) {
      setError("Upload a GPX file first.");
      return;
    }
    const speedKmh = Number.parseFloat(speed);
    if (!Number.isFinite(speedKmh) || speedKmh <= 0) {
      setError("Average speed must be a positive number (km/h).");
      return;
    }
    const dep = new Date(departure);
    if (Number.isNaN(dep.getTime())) {
      setError("Pick a valid departure date and time.");
      return;
    }

    setBestChoiceLoading(true);
    setError(null);
    try {
      const rec = await findBestDepartureForDay(route, dep, speedKmh);
      setBestChoice(rec);
    } catch (e) {
      setBestChoice(null);
      setError(e instanceof Error ? e.message : "Best choice failed.");
    } finally {
      setBestChoiceLoading(false);
    }
  }, [route, speed, departure]);

  const handleDownloadPdf = useCallback(async () => {
    if (!route || !segments) return;
    const speedKmh = Number.parseFloat(speed);
    setPdfLoading(true);
    setError(null);
    try {
      const { downloadRideReportPdf } = await import("@/lib/ride-report-pdf");
      await downloadRideReportPdf({
        routeName: route.name,
        gpxFileName: fileName,
        totalKm,
        departure: new Date(departure),
        speedKmh: Number.isFinite(speedKmh) ? speedKmh : DEFAULT_SPEED,
        route,
        segments,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "PDF export failed.");
    } finally {
      setPdfLoading(false);
    }
  }, [route, segments, fileName, totalKm, departure, speed]);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-8 sm:px-6">
      <header className="space-y-2">
        <h2 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl dark:text-zinc-50">
          Plan your ride with route weather
        </h2>
        <p className="max-w-2xl text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
          Upload a GPX track, set when you leave and your average speed. The app samples about
          every 10 km along the route, estimates arrival time at each point, and pulls hourly
          forecasts from Open-Meteo (no API key). Everything stays in your browser except those
          forecast requests.
        </p>
      </header>

      <section className="space-y-4">
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            const f = e.dataTransfer.files[0];
            if (f && (f.name.endsWith(".gpx") || f.type.includes("xml") || f.type === "")) {
              void onFile(f);
            }
          }}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-10 transition-colors ${
            dragOver
              ? "border-sky-500 bg-sky-50 dark:border-sky-400 dark:bg-sky-950/40"
              : "border-zinc-300 bg-zinc-50 hover:border-zinc-400 dark:border-zinc-700 dark:bg-zinc-900/50"
          }`}
        >
          <input
            type="file"
            accept=".gpx,application/gpx+xml,application/xml,text/xml"
            className="sr-only"
            onChange={(e) => void onFile(e.target.files?.[0] ?? null)}
          />
          <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
            Drop a GPX file here, or tap to choose
          </span>
          {fileName ? (
            <span className="mt-2 truncate text-xs text-zinc-500 dark:text-zinc-400">
              {fileName}
              {route ? ` · ${totalKm.toFixed(1)} km` : ""}
            </span>
          ) : (
            <span className="mt-2 text-xs text-zinc-500">Tracks or routes supported</span>
          )}
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <label htmlFor="departure" className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
              Departure (local)
            </label>
            <input
              id="departure"
              type="datetime-local"
              value={departure}
              onChange={(e) => setDeparture(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="speed" className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
              Average speed (km/h)
            </label>
            <input
              id="speed"
              type="number"
              min={1}
              step={0.5}
              value={speed}
              onChange={(e) => setSpeed(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
            />
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={() => void runForecast()}
            disabled={loading || !route}
            className="w-full rounded-xl bg-sky-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            {loading ? "Fetching forecasts…" : "Build forecast"}
          </button>
          <button
            type="button"
            onClick={() => void handleBestChoice()}
            disabled={bestChoiceLoading || !route}
            className="w-full rounded-xl border border-zinc-300 bg-white px-4 py-3 text-sm font-semibold text-zinc-800 shadow-sm transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:hover:bg-zinc-900 sm:w-auto"
          >
            {bestChoiceLoading ? "Finding best hour…" : "Best choice"}
          </button>
        </div>

        {bestChoice ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
            <p className="font-semibold">
              Best departure on this day: {format(bestChoice.departure, "HH:mm")}
            </p>
            <p className="mt-1 text-xs">
              Avg temp {bestChoice.averageTemperatureC.toFixed(0)}°C · rain{" "}
              {Math.round(bestChoice.averageRainProbability)}% · wind{" "}
              {Math.round(bestChoice.averageWindSpeedKmh)} km/h · tailwind{" "}
              {Math.round(bestChoice.tailwindShare * 100)}%
            </p>
            <button
              type="button"
              className="mt-2 rounded-md border border-emerald-300 bg-white px-2.5 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200 dark:hover:bg-emerald-900"
              onClick={() => setDeparture(localDateTimeInputValue(bestChoice.departure))}
            >
              Use this time
            </button>
          </div>
        ) : null}

        {error ? (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-200">
            {error}
          </p>
        ) : null}
      </section>

      {segments && chartRows && route ? (
        <section className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex flex-col gap-1">
              <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                {route.name ?? "Route"} · {totalKm.toFixed(1)} km
              </h2>
              <p className="text-xs text-zinc-500">
                Departing {format(new Date(departure), "EEE MMM d, yyyy HH:mm")}
              </p>
            </div>
            <div className="flex flex-col items-stretch gap-2 sm:items-end">
              <div
                role="tablist"
                aria-label="Results view"
                className="inline-flex shrink-0 rounded-lg border border-zinc-200 bg-zinc-100 p-0.5 dark:border-zinc-700 dark:bg-zinc-900"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={resultTab === "forecast"}
                  className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
                    resultTab === "forecast"
                      ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-50"
                      : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                  }`}
                  onClick={() => setResultTab("forecast")}
                >
                  Chart & segments
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={resultTab === "map"}
                  className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
                    resultTab === "map"
                      ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-50"
                      : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                  }`}
                  onClick={() => setResultTab("map")}
                >
                  Map & wind
                </button>
              </div>
              <button
                type="button"
                onClick={() => void handleDownloadPdf()}
                disabled={pdfLoading}
                className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm font-medium text-zinc-800 shadow-sm transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
              >
                {pdfLoading ? "Building PDF…" : "Download PDF report"}
              </button>
            </div>
          </div>

          {resultTab === "forecast" ? (
            <>
              <div className="rounded-2xl border border-zinc-200 bg-white p-3 shadow-sm dark:border-zinc-800 dark:bg-zinc-950 sm:p-4">
                <ElevationWeatherChart data={chartRows} />
                <p className="mt-2 text-center text-[11px] text-zinc-500 dark:text-zinc-400">
                  Rain % and wind use their own vertical scales (see tooltip). Elevation uses the left axis; temperature the right.
                </p>
              </div>
              <div>
                <h3 className="mb-3 text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  Segment summary (~10 km)
                </h3>
                <SegmentCards segments={segments} />
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                Route (blue) and wind direction at each forecast sample: arrow points where the wind is{" "}
                <strong>coming from</strong> (meteorological convention). Orange = headwind, green = tailwind, blue = crosswind along the route at that point. Tap a marker for details.
              </p>
              <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
                <RouteWindMap route={route} segments={segments} />
              </div>
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}
