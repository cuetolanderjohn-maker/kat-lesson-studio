"use client";

import { useEffect } from "react";
import { Capacitor } from "@capacitor/core";
import { withBasePath } from "@/lib/basePath";

export function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    // Configure native iOS/Android StatusBar so system icons remain dark & legible on Buttercream
    if (Capacitor.isNativePlatform()) {
      import("@capacitor/status-bar")
        .then(async ({ StatusBar, Style }) => {
          try {
            await StatusBar.setOverlaysWebView({ overlay: false });
            await StatusBar.setStyle({ style: Style.Light });
            if (Capacitor.getPlatform() === "android") {
              await StatusBar.setBackgroundColor({ color: "#FFFDF4" });
            }
          } catch {
            // ignore on unsupported WebViews
          }
        })
        .catch(() => {});
    }

    if ("serviceWorker" in navigator && !Capacitor.isNativePlatform()) {
      const swUrl = withBasePath("/sw.js");
      const scope = withBasePath("/");
      let refreshed = false;

      const onControllerChange = () => {
        if (refreshed) return;
        refreshed = true;
        window.location.reload();
      };

      navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);

      navigator.serviceWorker
        .register(swUrl, { scope, updateViaCache: "none" })
        .then((registration) => {
          void registration.update().catch(() => {});
        })
        .catch((err) => {
          console.warn("[PWA] Service worker registration skipped:", err);
        });

      return () => {
        navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
      };
    }
  }, []);

  return null;
}
