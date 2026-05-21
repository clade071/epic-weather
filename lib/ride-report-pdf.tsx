import { format } from "date-fns";
import {
  Circle,
  Document,
  G,
  Line,
  Page,
  Polyline,
  Rect,
  StyleSheet,
  Svg,
  Text,
  View,
  pdf,
} from "@react-pdf/renderer";
import type { ParsedRoute, RoutePoint, SegmentForecast } from "./types";

const MAP_W = 220;
const MAP_H = 140;
const PAD = 10;

const styles = StyleSheet.create({
  page: {
    paddingTop: 36,
    paddingBottom: 40,
    paddingHorizontal: 40,
    fontSize: 9,
    fontFamily: "Helvetica",
    color: "#18181b",
  },
  title: {
    fontSize: 16,
    fontFamily: "Helvetica-Bold",
    marginBottom: 4,
  },
  subtitle: { fontSize: 9, color: "#52525b", marginBottom: 12 },
  row: { flexDirection: "row", gap: 12, marginBottom: 10 },
  mapBox: {
    width: MAP_W,
    borderWidth: 1,
    borderColor: "#d4d4d8",
    borderStyle: "solid",
  },
  legend: { flex: 1, fontSize: 8, color: "#3f3f46", lineHeight: 1.35 },
  sectionTitle: {
    fontSize: 10,
    fontFamily: "Helvetica-Bold",
    marginTop: 6,
    marginBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: "#e4e4e7",
    paddingBottom: 4,
  },
  tableHeader: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#a1a1aa",
    paddingBottom: 3,
    marginBottom: 2,
    fontFamily: "Helvetica-Bold",
    fontSize: 7,
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 0.5,
    borderBottomColor: "#e4e4e7",
    paddingVertical: 3,
    fontSize: 7,
    alignItems: "center",
  },
  colLeg: { width: "11%" },
  colEta: { width: "14%" },
  colWx: { width: "14%" },
  colT: { width: "7%" },
  colApp: { width: "8%" },
  colRain: { width: "8%" },
  colWs: { width: "9%" },
  colWf: { width: "7%" },
  colBr: { width: "7%" },
  colRel: { width: "15%" },
  weatherCell: { flexDirection: "row", alignItems: "center" },
  weatherDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 3,
  },
  weatherCode: {
    fontSize: 6.5,
    color: "#3f3f46",
    fontFamily: "Helvetica-Bold",
  },
  footer: {
    position: "absolute",
    bottom: 22,
    left: 40,
    right: 40,
    fontSize: 7,
    color: "#71717a",
    textAlign: "center",
  },
});

export type RideReportInput = {
  routeName?: string;
  gpxFileName: string | null;
  totalKm: number;
  departure: Date;
  speedKmh: number;
  route: ParsedRoute;
  segments: SegmentForecast[];
};

function weatherVisual(segment: SegmentForecast): {
  code: string;
  label: string;
  color: string;
} {
  if (segment.precipitationProbability >= 55 || segment.precipitationMm >= 0.4) {
    return { code: "RAIN", label: "Rainy", color: "#2563eb" };
  }
  if (segment.precipitationProbability >= 30) {
    return { code: "CLOUD", label: "Cloudy", color: "#64748b" };
  }
  if (segment.windSpeedKmh >= 40) {
    return { code: "WIND", label: "Windy", color: "#0f766e" };
  }
  if (segment.precipitationProbability >= 12) {
    return { code: "FAIR", label: "Partly cloudy", color: "#94a3b8" };
  }
  return { code: "SUN", label: "Sunny", color: "#eab308" };
}

function windVsRouteLabel(kind: SegmentForecast["windRelative"]): string {
  switch (kind) {
    case "tailwind":
      return "Tailwind";
    case "headwind":
      return "Headwind";
    default:
      return "Crosswind";
  }
}

function thinPoints(pts: RoutePoint[], max: number): RoutePoint[] {
  if (pts.length <= max) return pts;
  const out: RoutePoint[] = [];
  const step = (pts.length - 1) / (max - 1);
  for (let k = 0; k < max; k++) {
    out.push(pts[Math.round(k * step)]!);
  }
  return out;
}

function projectRoute(points: RoutePoint[]) {
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;
  for (const p of points) {
    minLat = Math.min(minLat, p.lat);
    maxLat = Math.max(maxLat, p.lat);
    minLng = Math.min(minLng, p.lng);
    maxLng = Math.max(maxLng, p.lng);
  }
  const dLat = Math.max(1e-8, maxLat - minLat);
  const dLng = Math.max(1e-8, maxLng - minLng);
  const proj = (lat: number, lng: number) => {
    const x = PAD + ((lng - minLng) / dLng) * (MAP_W - 2 * PAD);
    const y = PAD + ((maxLat - lat) / dLat) * (MAP_H - 2 * PAD);
    return { x, y };
  };
  return proj;
}

function RideReportDocument({
  routeName,
  gpxFileName,
  totalKm,
  departure,
  speedKmh,
  route,
  segments,
}: RideReportInput) {
  const pts = thinPoints(route.points, 700);
  const proj = projectRoute(pts);
  const linePts = pts.map((p) => proj(p.lat, p.lng));
  const poly = linePts.map(({ x, y }) => `${x},${y}`).join(" ");

  const title = routeName?.trim() || "Ride";

  return (
    <Document
      title={`${title} — weather`}
      subject="Cycling route forecast (Open-Meteo)"
      creator="epic-weather"
    >
      <Page size="A4" style={styles.page} wrap>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>
          {gpxFileName ? `GPX: ${gpxFileName} · ` : ""}
          {totalKm.toFixed(1)} km · departure {format(departure, "yyyy-MM-dd HH:mm")} · avg{" "}
          {speedKmh} km/h · samples ~10 km (Open-Meteo hourly)
        </Text>

        <View style={styles.row}>
          <View style={styles.legend}>
            <Text>
              Route sketch (north up). Blue line = GPX. At each sample: short line = wind direction
              (from, meteorological °). Orange = headwind, green = tailwind, blue = cross vs riding
              direction. Weather code in table: SUN/FAIR/CLOUD/RAIN/WIND.
            </Text>
          </View>
          <View style={styles.mapBox}>
            <Svg width={MAP_W} height={MAP_H} viewBox={`0 0 ${MAP_W} ${MAP_H}`}>
              <Rect x={0} y={0} width={MAP_W} height={MAP_H} fill="#fafafa" />
              <Polyline
                points={poly}
                fill="none"
                stroke="#0ea5e9"
                strokeWidth={2.2}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {segments.map((s, i) => {
                const { x, y } = proj(s.lat, s.lng);
                const stroke =
                  s.windRelative === "headwind"
                    ? "#ea580c"
                    : s.windRelative === "tailwind"
                      ? "#16a34a"
                      : "#2563eb";
                const rad = (s.windFromDeg * Math.PI) / 180;
                const len = 14;
                const x1 = x + Math.sin(rad) * len;
                const y1 = y - Math.cos(rad) * len;
                return (
                  <G key={`m-${i}`}>
                    <Circle cx={x} cy={y} r={2.2} fill="#ffffff" stroke={stroke} strokeWidth={1} />
                    <Line x1={x1} y1={y1} x2={x} y2={y} stroke={stroke} strokeWidth={1.8} />
                  </G>
                );
              })}
            </Svg>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Segments (~10 km)</Text>

        <View style={styles.tableHeader}>
          <Text style={styles.colLeg}>Leg (km)</Text>
          <Text style={styles.colEta}>ETA</Text>
          <Text style={styles.colWx}>Weather</Text>
          <Text style={styles.colT}>°C</Text>
          <Text style={styles.colApp}>Feel</Text>
          <Text style={styles.colRain}>Rain%</Text>
          <Text style={styles.colWs}>Wind</Text>
          <Text style={styles.colWf}>W°</Text>
          <Text style={styles.colBr}>Hd°</Text>
          <Text style={styles.colRel}>vs route</Text>
        </View>

        {segments.map((s, i) => (
          <View key={`r-${i}`} style={styles.tableRow} wrap={false}>
            {(() => {
              const wx = weatherVisual(s);
              return (
                <>
                  <Text style={styles.colLeg}>
                    {i === 0 && s.segmentEndKm < 0.001
                      ? "Start"
                      : `${s.segmentStartKm.toFixed(1)}–${s.segmentEndKm.toFixed(1)}`}
                  </Text>
                  <Text style={styles.colEta}>{format(s.passageTime, "MM-dd HH:mm")}</Text>
                  <View style={[styles.colWx, styles.weatherCell]}>
                    <View style={[styles.weatherDot, { backgroundColor: wx.color }]} />
                    <Text style={styles.weatherCode}>{wx.code}</Text>
                  </View>
                  <Text style={styles.colT}>{s.temperatureC.toFixed(0)}</Text>
                  <Text style={styles.colApp}>{s.apparentTemperatureC.toFixed(0)}</Text>
                  <Text style={styles.colRain}>{Math.round(s.precipitationProbability)}</Text>
                  <Text style={styles.colWs}>{Math.round(s.windSpeedKmh)}</Text>
                  <Text style={styles.colWf}>{Math.round(s.windFromDeg)}</Text>
                  <Text style={styles.colBr}>{Math.round(s.bearingDeg)}</Text>
                  <Text style={styles.colRel}>{`${wx.label} · ${windVsRouteLabel(s.windRelative)}`}</Text>
                </>
              );
            })()}
          </View>
        ))}

        <Text
          style={styles.footer}
          fixed
        >
          epic-weather · forecast Open-Meteo (no key) · generated {format(new Date(), "yyyy-MM-dd HH:mm")}
        </Text>
      </Page>
    </Document>
  );
}

function safePdfFileName(gpxFileName: string | null, departure: Date): string {
  const base = (gpxFileName ?? "route").replace(/\.[^.]+$/, "");
  const slug = base.replace(/[^\w.-]+/g, "-").slice(0, 48);
  const d = format(departure, "yyyy-MM-dd");
  return `ride-weather-${slug}-${d}.pdf`;
}

export async function downloadRideReportPdf(input: RideReportInput): Promise<void> {
  const blob = await pdf(<RideReportDocument {...input} />).toBlob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = safePdfFileName(input.gpxFileName, input.departure);
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
