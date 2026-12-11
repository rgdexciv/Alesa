"use client";

/**
 * Calculator inputs, kept in localStorage so the app reopens where it was left.
 * A tiny external store: synchronous, no provider, safe to prerender.
 */
import { useCallback, useSyncExternalStore } from "react";

const PREFIX = "alesa:tool:";
const cache = new Map<string, object>();
const listeners = new Map<string, Set<() => void>>();

function read<T extends object>(key: string, defaults: T): T {
  const cached = cache.get(key);
  if (cached) return cached as T;

  let value = defaults;
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        value = { ...defaults, ...parsed };
      }
    }
  } catch {
    // Storage blocked or corrupt: fall back to defaults.
  }
  cache.set(key, value);
  return value;
}

export function writeToolState(key: string, value: object): void {
  cache.set(key, value);
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Storage full or blocked: the value still lives for this session.
  }
  listeners.get(key)?.forEach((notify) => notify());
}

const CURRENT_PROJECT = "alesa:project";

/** Id of the project last saved to, or null. Read in event handlers only: there is no storage while prerendering. */
export function readCurrentProject(): number | null {
  try {
    const id = Number(window.localStorage.getItem(CURRENT_PROJECT));
    return Number.isInteger(id) && id > 0 ? id : null;
  } catch {
    return null;
  }
}

export function writeCurrentProject(id: number | null): void {
  try {
    if (id == null) window.localStorage.removeItem(CURRENT_PROJECT);
    else window.localStorage.setItem(CURRENT_PROJECT, String(id));
  } catch {
    // Storage blocked: the next save starts at "No project".
  }
}

/**
 * `defaults` must be a module-level constant: it doubles as the prerendered
 * snapshot and as the fallback for any key missing from storage.
 */
export function useToolState<T extends object>(key: string, defaults: T) {
  const subscribe = useCallback(
    (notify: () => void) => {
      let set = listeners.get(key);
      if (!set) {
        set = new Set();
        listeners.set(key, set);
      }
      set.add(notify);
      return () => {
        set.delete(notify);
      };
    },
    [key],
  );

  const state = useSyncExternalStore(
    subscribe,
    () => read(key, defaults),
    () => defaults,
  );

  const patch = useCallback(
    (partial: Partial<T>) => writeToolState(key, { ...read(key, defaults), ...partial }),
    [key, defaults],
  );
  const reset = useCallback(() => writeToolState(key, defaults), [key, defaults]);

  return [state, patch, reset] as const;
}
