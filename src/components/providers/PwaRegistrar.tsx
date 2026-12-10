"use client";

import { useEffect } from "react";

export function PwaRegistrar() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }

    const swUrl = "/sw.js";
    navigator.serviceWorker
      .register(swUrl)
      .then((reg) => {
        // Also ensure firebase-messaging-sw.js params can be passed if needed
        void reg.update().catch(() => undefined);
      })
      .catch(() => undefined);
  }, []);

  return null;
}
