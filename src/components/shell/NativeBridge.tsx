"use client";

import { Capacitor, type PluginListenerHandle } from "@capacitor/core";
import { useEffect } from "react";
import { syncSystemChrome } from "@/lib/theme";

/** A software keyboard takes at least this much height, in CSS pixels. */
const KEYBOARD_MIN_HEIGHT = 150;

/**
 * Marks the root element with `data-keyboard` while the software keyboard is up, so the
 * tab bar can make room for it. Focus alone is not the sign: Android keeps a field
 * focused after Back closes the keyboard, and the tab bar would stay hidden.
 */
function watchKeyboard(): () => void {
  const viewport = window.visualViewport;
  if (!viewport) return () => {};

  const root = document.documentElement;
  let width = 0;
  let tallest = 0;
  const measure = () => {
    // Pinch zoom shrinks the visual viewport as well; the scale takes that back out.
    const currentWidth = Math.round(viewport.width * viewport.scale);
    const height = viewport.height * viewport.scale;
    // A turned screen starts the measure again.
    if (currentWidth !== width) {
      width = currentWidth;
      tallest = height;
    }
    tallest = Math.max(tallest, height);
    root.toggleAttribute("data-keyboard", tallest - height > KEYBOARD_MIN_HEIGHT);
  };

  measure();
  viewport.addEventListener("resize", measure);
  return () => {
    viewport.removeEventListener("resize", measure);
    root.removeAttribute("data-keyboard");
  };
}

/**
 * Platform glue with no UI.
 * Everywhere: tracks the software keyboard for the tab bar.
 * In the APK: Android back closes an open sheet, else steps through in-app history,
 * then backgrounds the app.
 * In a browser: registers the service worker so the site keeps working offline.
 */
export function NativeBridge() {
  useEffect(() => {
    syncSystemChrome();
    const stopWatchingKeyboard = watchKeyboard();

    if (!Capacitor.isNativePlatform()) {
      if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
        navigator.serviceWorker.register("/sw.js").catch(() => {});
      }
      return stopWatchingKeyboard;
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
      stopWatchingKeyboard();
    };
  }, []);

  return null;
}
