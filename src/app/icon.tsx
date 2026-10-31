import { ImageResponse } from "next/og";

export const size = { width: 32, height: 32 };
export const contentType = "image/png";

/** Same mark as src/components/brand/logo.tsx (Lucide "Scan", bg-foreground
 * square + text-background icon) — favicons can't read CSS variables, so the
 * light-mode --foreground/--background hex values are hardcoded here. */
export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#172033",
          borderRadius: 8,
        }}
      >
        <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="#f8f7f3" strokeWidth={2.5}>
          <path d="M3 7V5a2 2 0 0 1 2-2h2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M17 3h2a2 2 0 0 1 2 2v2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M21 17v2a2 2 0 0 1-2 2h-2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M7 21H5a2 2 0 0 1-2-2v-2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    ),
    { ...size }
  );
}
