"use client";

import { Capacitor, type PluginListenerHandle } from "@capacitor/core";
import { useEffect } from "react";
import { syncSystemChrome } from "@/lib/theme";

/**
 * Platform glue with no UI.
 * In the APK: Android back closes an open sheet, else steps through in-app history,
 * then backgrounds the app.
 * In a browser: registers the service worker so the site keeps working offline.
 */
export function NativeBridge() {
  useEffect(() => {
    syncSystemChrome();

    if (!Capacitor.isNativePlatform()) {
      if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
        navigator.serviceWorker.register("/sw.js").catch(() => {});
      }
      return;
    }

    let handle: PluginListenerHandle | undefined;
    let cancelled = false;

    import("@capacitor/app")
      .then(({ App }) =>
        App.addListener("backButton", ({ canGoBack }) => {
          // An open sheet takes Back first, as a native dialog does.
          const sheet = document.querySelector<HTMLDialogElement>("dialog[open]");
          if (sheet) sheet.close();
          else if (canGoBack) window.history.back();
          else App.minimizeApp();
        }),
      )
      .then((listener) => {
        if (cancelled) listener.remove();
        else handle = listener;
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      handle?.remove();
    };
  }, []);

  return null;
}
