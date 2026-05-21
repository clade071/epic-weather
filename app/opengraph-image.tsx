import { ImageResponse } from "next/og";
import { siteDescription, siteName } from "@/lib/site";

export const alt = siteName;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          width: "100%",
          height: "100%",
          padding: 64,
          background: "linear-gradient(135deg, #0c4a6e 0%, #0ea5e9 50%, #38bdf8 100%)",
          color: "#f8fafc",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <div style={{ fontSize: 56, fontWeight: 700, lineHeight: 1.15, maxWidth: 900 }}>
          {siteName}
        </div>
        <div style={{ fontSize: 28, marginTop: 24, lineHeight: 1.4, opacity: 0.92, maxWidth: 880 }}>
          {siteDescription}
        </div>
      </div>
    ),
    { ...size },
  );
}
