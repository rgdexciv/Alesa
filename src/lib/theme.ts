"use client";

/** Light and dark theme, switched by `data-theme` on the root element. */
import { Capacitor, registerPlugin, SystemBars, SystemBarsStyle } from "@capacitor/core";
import { useSyncExternalStore } from "react";
import { THEME_COLOR, THEME_KEY, type Theme } from "./theme-boot";

/** Native side: android/app/src/main/java/app/alesa/civil/AppChromePlugin.java */
const AppChrome = registerPlugin<{ setBackground(options: { color: string }): Promise<void> }>(
  "AppChrome",
);

const listeners = new Set<() => void>();

function currentTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

/** Match the browser chrome, the Android bar icons and the colour behind them to the theme. */
export function syncSystemChrome(theme: Theme = currentTheme()): void {
  document
    .querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
    .forEach((meta) => {
      meta.content = THEME_COLOR[theme];
    });
  if (Capacitor.isNativePlatform()) {
    // In this order: setting the style puts the phone's own background back.
    SystemBars.setStyle({
      style: theme === "dark" ? SystemBarsStyle.Dark : SystemBarsStyle.Light,
    })
      .catch(() => {})
      .then(() => AppChrome.setBackground({ color: THEME_COLOR[theme] }))
      .catch(() => {});
  }
}

export function setTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Storage blocked: the choice still holds for this session.
  }
  syncSystemChrome(theme);
  listeners.forEach((notify) => notify());
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, currentTheme, () => "light");
}
