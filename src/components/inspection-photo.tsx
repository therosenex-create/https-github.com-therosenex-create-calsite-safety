"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { PHOTO_JPEG_QUALITY, fittedSize } from "@/lib/photo-fit";
import { inspectionPhotoAction } from "@/server/actions";

async function compressPhoto(file: File) {
  const bitmap = await createImageBitmap(file);
  const { width, height } = fittedSize(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", PHOTO_JPEG_QUALITY));
  if (!blob) throw new Error("blob");
  return blob;
}

export function InspectionPhoto({
  inspectionId,
  addLabel,
  retryLabel,
  sentLabel,
  failedLabel,
  offlineLabel,
  tooLargeLabel,
  fileLabel,
  cameraLabel,
  libraryLabel,
}: {
  inspectionId: string;
  addLabel: string;
  retryLabel: string;
  sentLabel: string;
  failedLabel: string;
  offlineLabel: string;
  tooLargeLabel: string;
  fileLabel: string;
  cameraLabel: string;
  libraryLabel: string;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const [retryFile, setRetryFile] = useState<File | null>(null);
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "failed">("idle");
  const [message, setMessage] = useState("");
  const sending = useRef(false);

  async function send(file: File) {
    if (sending.current) return;
    sending.current = true;
    try {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setRetryFile(file);
      setStatus("failed");
      setMessage(offlineLabel);
      return;
    }
    setStatus("sending");
    setMessage("");
    try {
      const blob = await compressPhoto(file);
      if (blob.size > 8 * 1024 * 1024) {
        setRetryFile(null);
        setStatus("failed");
        setMessage(tooLargeLabel);
        return;
      }
      const stem = file.name.replace(/\.[^.]+$/, "").replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "inspection";
      const body = new FormData();
      body.set("file", new File([blob], `${stem}.jpg`, { type: "image/jpeg" }));
      const result = await inspectionPhotoAction(inspectionId, {}, body);
      if (result.error) {
        setRetryFile(file);
        setStatus("failed");
        setMessage(result.error);
        return;
      }
      setRetryFile(null);
      if (input.current) input.current.value = "";
      if (camera.current) camera.current.value = "";
      setStatus("sent");
      setMessage(sentLabel);
      router.refresh();
    } catch {
      setRetryFile(file);
      setStatus("failed");
      setMessage(failedLabel);
    }
    } finally {
      sending.current = false;
    }
  }

  return (
    <div className="mt-4 space-y-3">
      <p className="hint">{fileLabel}</p>
      <label className="block">
        <span className="label">{cameraLabel}</span>
        <input
          ref={camera}
          className="input w-full min-h-12 text-base"
          type="file"
          accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
          capture="environment"
          disabled={status === "sending"}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void send(file);
          }}
        />
      </label>
      <label className="block">
        <span className="label">{libraryLabel}</span>
        <input
          ref={input}
          className="input w-full min-h-12 text-base"
          type="file"
          accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
          disabled={status === "sending"}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void send(file);
          }}
        />
      </label>
      {message ? (
        <p className={status === "failed" ? "alert" : "note"} role="status">
          {message}
        </p>
      ) : null}
      {status === "failed" && retryFile ? (
        <button className="btn min-h-14 w-full text-base" type="button" onClick={() => void send(retryFile)}>
          {retryLabel}
        </button>
      ) : (
        <p className="hint">{addLabel}</p>
      )}
    </div>
  );
}
