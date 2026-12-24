"use client";

import { useEffect, useState, type ReactNode } from "react";
import { checkInRequiresConnection } from "@/lib/offline-queue";

export function CheckInConnection({ message, children }: { message: string; children: ReactNode }) {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const update = () => setOffline(typeof navigator !== "undefined" && navigator.onLine === false);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  if (!checkInRequiresConnection()) return children;
  return (
    <div>
      {offline ? (
        <p className="alert mb-4" role="status">
          {message}
        </p>
      ) : null}
      <fieldset disabled={offline} className="min-w-0 border-0 p-0">
        {children}
      </fieldset>
    </div>
  );
}
