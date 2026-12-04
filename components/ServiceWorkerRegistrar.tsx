"use client";

import { useEffect } from "react";
import { withBasePath } from "@/lib/basePath";

export function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }

    const swUrl = withBasePath("/sw.js");
    const scope = withBasePath("/");

    navigator.serviceWorker
      .register(swUrl, { scope })
      .catch((err) => {
        console.warn("[PWA] Service worker registration skipped:", err);
      });
  }, []);

  return null;
}
