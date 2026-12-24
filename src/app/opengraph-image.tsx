import { ImageResponse } from "next/og";

export const alt = "FieldBrim construction safety software";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#0B1F3A",
          color: "white",
          padding: "72px",
        }}
      >
        <div style={{ display: "flex", fontSize: 28, letterSpacing: 2, color: "#F3F0E8" }}>CONSTRUCTION SAFETY SOFTWARE</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ display: "flex", fontSize: 84, fontWeight: 700 }}>FieldBrim</div>
          <div style={{ display: "flex", fontSize: 36, color: "#F3F0E8", maxWidth: 900 }}>
            Jobsite safety records for California contractors. English and Spanish.
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 24, color: "#C2410C" }}>fieldbrim.com</div>
      </div>
    ),
    size,
  );
}
