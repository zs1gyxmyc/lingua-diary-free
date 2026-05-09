import { ImageResponse } from "next/og";

export const size = { width: 192, height: 192 };
export const contentType = "image/png";
export const dynamic = "force-static";

export default function AppIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: 192,
          height: 192,
          background: "linear-gradient(135deg, #3D8B6E 0%, #2a6b54 100%)",
          borderRadius: 42,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexDirection: "column",
          gap: 8,
        }}
      >
        <svg
          width={76}
          height={76}
          viewBox="0 0 24 24"
          fill="none"
          stroke="rgba(255,255,255,0.95)"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
          <path d="M8 7h6M8 11h8" />
        </svg>
        <div style={{ display: "flex", gap: 5 }}>
          {["#7CC4A8", "#FFB347", "#FF6B6B", "#4F9CF9"].map((c, i) => (
            <div
              key={i}
              style={{ width: 9, height: 9, borderRadius: "50%", background: c }}
            />
          ))}
        </div>
      </div>
    ),
    { width: 192, height: 192 }
  );
}
