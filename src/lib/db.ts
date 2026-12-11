"use client";

/** Saved calculations and their projects, stored on the device in IndexedDB. */
import Dexie, { type EntityTable } from "dexie";
import { cleanName, type Project } from "./projects";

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
  /** Project this save belongs to. Absent when it has none. */
  projectId?: number;
}

export const db = new Dexie("alesa") as Dexie & {
  history: EntityTable<HistoryEntry, "id">;
  projects: EntityTable<Project, "id">;
};

db.version(1).stores({
  history: "++id, ts, path",
});
// Version 2 adds projects. Saves made before it have no projectId.
db.version(2).stores({
  history: "++id, ts, path, projectId",
  projects: "++id",
});

export function saveToHistory(entry: Omit<HistoryEntry, "id" | "ts">) {
  return db.history.add({ ...entry, ts: Date.now() });
}

export async function createProject(name: string): Promise<Project> {
  const project = { name: cleanName(name), ts: Date.now() };
  const id = await db.projects.add(project);
  return { ...project, id };
}

export function renameProject(id: number, name: string) {
  return db.projects.update(id, { name: cleanName(name) });
}

/** Remove a project, and either its saves or only their link to it. */
export function deleteProject(id: number, withSaves: boolean) {
  return db.transaction("rw", db.projects, db.history, async () => {
    const saves = db.history.where("projectId").equals(id);
    if (withSaves) {
      await saves.delete();
    } else {
      await saves.modify((entry) => {
        delete entry.projectId;
      });
    }
    await db.projects.delete(id);
  });
}

/** Put a save in a project, or in none with `null`. */
export function moveEntry(id: number, projectId: number | null) {
  return db.history
    .where("id")
    .equals(id)
    .modify((entry) => {
      if (projectId == null) delete entry.projectId;
      else entry.projectId = projectId;
    });
}
