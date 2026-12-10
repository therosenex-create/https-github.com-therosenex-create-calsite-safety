"use client";

import { useState } from "react";

type Labels = {
  capture: string;
  clear: string;
  saved: string;
  accuracy: string;
  locating: string;
  denied: string;
  unavailable: string;
  hint: string;
};

type Point = { lat: string; lng: string; acc: string };

/** Optional one-time GPS capture. Writes hidden latitude/longitude/locationAccuracyM inputs. */
export function GeoCapture({
  labels,
  latitude,
  longitude,
  accuracy,
}: {
  labels: Labels;
  latitude?: string | null;
  longitude?: string | null;
  accuracy?: number | null;
}) {
  const [point, setPoint] = useState<Point>({
    lat: latitude ?? "",
    lng: longitude ?? "",
    acc: accuracy == null ? "" : String(accuracy),
  });
  const [status, setStatus] = useState<"idle" | "locating" | "denied" | "unavailable">("idle");

  function capture() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setStatus("unavailable");
      return;
    }
    setStatus("locating");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setPoint({
          lat: position.coords.latitude.toFixed(6),
          lng: position.coords.longitude.toFixed(6),
          acc: String(Math.round(position.coords.accuracy)),
        });
        setStatus("idle");
      },
      (error) => setStatus(error.code === error.PERMISSION_DENIED ? "denied" : "unavailable"),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  }

  return (
    <div className="space-y-2">
      <input type="hidden" name="latitude" value={point.lat} />
      <input type="hidden" name="longitude" value={point.lng} />
      <input type="hidden" name="locationAccuracyM" value={point.acc} />
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn-secondary" onClick={capture} disabled={status === "locating"}>
          {status === "locating" ? labels.locating : labels.capture}
        </button>
        {point.lat ? (
          <>
            <span className="text-sm" data-testid="geo-point">
              {labels.saved} {point.lat}, {point.lng}
              {point.acc ? ` · ${labels.accuracy} ${point.acc} m` : ""}
            </span>
            <button type="button" className="text-sm underline" onClick={() => setPoint({ lat: "", lng: "", acc: "" })}>
              {labels.clear}
            </button>
          </>
        ) : null}
      </div>
      {status === "denied" ? <p className="alert" role="alert">{labels.denied}</p> : null}
      {status === "unavailable" ? <p className="alert" role="alert">{labels.unavailable}</p> : null}
      <p className="hint">{labels.hint}</p>
    </div>
  );
}
