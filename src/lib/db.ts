"use client";

/** Saved calculations, stored on the device in IndexedDB. */
import Dexie, { type EntityTable } from "dexie";

export interface HistoryEntry {
  id: number;
  /** Route of the calculator, e.g. "/concrete/mix/" */
  path: string;
  /** Calculator name */
  title: string;
  /** One-line result, e.g. "9 bags, 0.45 m³ sand" */
  summary: string;
  /** Key and snapshot of the calculator's inputs, for restoring */
  storeKey: string;
  state: object;
  /** Saved at, ms since epoch */
  ts: number;
}

export const db = new Dexie("alesa") as Dexie & {
  history: EntityTable<HistoryEntry, "id">;
};

db.version(1).stores({
  history: "++id, ts, path",
});

export function saveToHistory(entry: Omit<HistoryEntry, "id" | "ts">) {
  return db.history.add({ ...entry, ts: Date.now() });
}
