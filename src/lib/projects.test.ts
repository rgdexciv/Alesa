import { describe, expect, it } from "vitest";
import {
  calculations,
  cleanName,
  countEntries,
  filterEntries,
  nameProblem,
  projectOf,
  resolveFilter,
  sortProjects,
  type Project,
} from "./projects";

const projects: Project[] = [
  { id: 1, name: "Reyes residence", ts: 1 },
  { id: 2, name: "Barangay road", ts: 2 },
  { id: 3, name: "Phase 10", ts: 3 },
  { id: 4, name: "Phase 2", ts: 4 },
];

// Save 5 points at a project that was deleted.
const entries = [
  { id: 1, projectId: 1 },
  { id: 2, projectId: 2 },
  { id: 3 },
  { id: 4, projectId: 1 },
  { id: 5, projectId: 99 },
];

describe("project names", () => {
  it("trims and collapses spaces", () => {
    expect(cleanName("  Reyes   residence \n")).toBe("Reyes residence");
  });

  it("rejects empty, long and duplicate names", () => {
    expect(nameProblem("   ", projects)).toBe("Enter a project name.");
    expect(nameProblem("x".repeat(61), projects)).toBe("Use 60 characters or fewer.");
    expect(nameProblem("x".repeat(60), projects)).toBeNull();
    expect(nameProblem(" barangay  ROAD ", projects)).toBe("A project with this name already exists.");
    expect(nameProblem("Barangay road 2", projects)).toBeNull();
  });

  it("lets a project keep its own name when renamed", () => {
    expect(nameProblem("Barangay Road", projects, 2)).toBeNull();
    expect(nameProblem("Reyes residence", projects, 2)).toBe("A project with this name already exists.");
  });
});

describe("project lists", () => {
  it("sorts by name with numbers in order", () => {
    expect(sortProjects(projects, null).map((p) => p.name)).toEqual([
      "Barangay road",
      "Phase 2",
      "Phase 10",
      "Reyes residence",
    ]);
  });

  it("puts the current project first and leaves the input alone", () => {
    expect(sortProjects(projects, 1).map((p) => p.id)).toEqual([1, 2, 4, 3]);
    expect(sortProjects(projects, 99).map((p) => p.id)).toEqual([2, 4, 3, 1]);
    expect(projects.map((p) => p.id)).toEqual([1, 2, 3, 4]);
  });

  it("finds the project of a save", () => {
    expect(projectOf({ projectId: 2 }, projects)?.name).toBe("Barangay road");
    expect(projectOf({}, projects)).toBeUndefined();
    expect(projectOf({ projectId: 99 }, projects)).toBeUndefined();
  });
});

describe("history by project", () => {
  it("filters saves", () => {
    expect(filterEntries(entries, "all", projects).map((e) => e.id)).toEqual([1, 2, 3, 4, 5]);
    expect(filterEntries(entries, 1, projects).map((e) => e.id)).toEqual([1, 4]);
    expect(filterEntries(entries, 3, projects)).toEqual([]);
  });

  it("lists a save whose project is gone under no project", () => {
    expect(filterEntries(entries, "none", projects).map((e) => e.id)).toEqual([3, 5]);
  });

  it("counts every save exactly once", () => {
    const counts = countEntries(entries, projects);
    expect(counts.none).toBe(2);
    expect([...counts.byProject]).toEqual([
      [1, 2],
      [2, 1],
    ]);
    const total = counts.none + [...counts.byProject.values()].reduce((sum, n) => sum + n, 0);
    expect(total).toBe(entries.length);
  });

  it("drops a filter on a deleted project", () => {
    expect(resolveFilter(2, projects)).toBe(2);
    expect(resolveFilter(99, projects)).toBe("all");
    expect(resolveFilter("none", projects)).toBe("none");
    expect(resolveFilter("all", [])).toBe("all");
  });

  it("words the count", () => {
    expect(calculations(1)).toBe("1 calculation");
    expect(calculations(0)).toBe("0 calculations");
    expect(calculations(4)).toBe("4 calculations");
  });
});
