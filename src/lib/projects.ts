/**
 * Projects group saved calculations. These helpers are pure, kept apart from
 * the database so they can be tested.
 */

export interface Project {
  id: number;
  name: string;
  /** Created at, ms since epoch */
  ts: number;
}

/** What the history list shows: everything, saves with no project, or one project by id. */
export type ProjectFilter = "all" | "none" | number;

export const NAME_LIMIT = 60;

/** Trim and collapse runs of spaces. */
export function cleanName(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

/**
 * Why a name cannot be used, or null when it can. Names differing only in
 * letter case count as the same. `exceptId` skips the project being renamed.
 */
export function nameProblem(
  raw: string,
  projects: readonly Project[],
  exceptId?: number,
): string | null {
  const name = cleanName(raw);
  if (!name) return "Enter a project name.";
  if (name.length > NAME_LIMIT) return `Use ${NAME_LIMIT} characters or fewer.`;
  const key = name.toLocaleLowerCase();
  const taken = projects.some(
    (project) => project.id !== exceptId && project.name.toLocaleLowerCase() === key,
  );
  return taken ? "A project with this name already exists." : null;
}

/** By name, with the project `firstId` moved to the front when it exists. */
export function sortProjects(projects: readonly Project[], firstId: number | null): Project[] {
  return [...projects].sort((a, b) => {
    if (a.id === firstId) return -1;
    if (b.id === firstId) return 1;
    return a.name.localeCompare(b.name, undefined, { sensitivity: "base", numeric: true });
  });
}

/** The project a save belongs to. Undefined when it has none or the project is gone. */
export function projectOf(
  entry: { projectId?: number },
  projects: readonly Project[],
): Project | undefined {
  return entry.projectId == null
    ? undefined
    : projects.find((project) => project.id === entry.projectId);
}

/** A filter naming a project that no longer exists falls back to everything. */
export function resolveFilter(filter: ProjectFilter, projects: readonly Project[]): ProjectFilter {
  return typeof filter === "number" && !projects.some((project) => project.id === filter)
    ? "all"
    : filter;
}

export function filterEntries<T extends { projectId?: number }>(
  entries: readonly T[],
  filter: ProjectFilter,
  projects: readonly Project[],
): T[] {
  if (filter === "all") return [...entries];
  if (filter === "none") return entries.filter((entry) => !projectOf(entry, projects));
  return entries.filter((entry) => entry.projectId === filter);
}

/** Saves per project, and saves with no project. */
export function countEntries(
  entries: readonly { projectId?: number }[],
  projects: readonly Project[],
): { none: number; byProject: Map<number, number> } {
  const byProject = new Map<number, number>();
  let none = 0;
  for (const entry of entries) {
    const project = projectOf(entry, projects);
    if (project) byProject.set(project.id, (byProject.get(project.id) ?? 0) + 1);
    else none += 1;
  }
  return { none, byProject };
}

/** "1 calculation", "4 calculations". */
export function calculations(count: number): string {
  return `${count} calculation${count === 1 ? "" : "s"}`;
}
