"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { ChevronRight, FolderInput, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { db, deleteProject, moveEntry, renameProject, type HistoryEntry } from "@/lib/db";
import {
  calculations,
  countEntries,
  filterEntries,
  NAME_LIMIT,
  nameProblem,
  projectOf,
  resolveFilter,
  sortProjects,
  type Project,
  type ProjectFilter,
} from "@/lib/projects";
import { readCurrentProject, writeCurrentProject, writeToolState } from "@/lib/store";
import { Button } from "../ui/Button";
import { ProjectSheet } from "../ui/ProjectSheet";
import { SelectField } from "../ui/SelectField";
import { TextField } from "../ui/TextField";

const STORAGE_FAILED = "Storage may be full or blocked.";

const when = (ts: number) =>
  new Date(ts).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

/** DOM id of a save's bin button, so focus can return to it. */
const binId = (entry: HistoryEntry) => `delete-save-${entry.id}`;

export function HistoryList() {
  const router = useRouter();
  const entries = useLiveQuery(() => db.history.orderBy("ts").reverse().toArray(), []);
  const projects = useLiveQuery(() => db.projects.toArray(), []);
  const [chosen, setChosen] = useState<ProjectFilter>("all");
  const [moving, setMoving] = useState<HistoryEntry | null>(null);
  /** Id of the save whose row is asking "Delete this calculation?", one at a time. */
  const [deleting, setDeleting] = useState<number | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  /** Put the saved inputs back into the calculator, then open it. */
  const reopen = (entry: HistoryEntry) => {
    writeToolState(entry.storeKey, entry.state);
    router.push(entry.path);
  };

  if (!entries || !projects) {
    return <p className="text-ink-2">Loading saved calculations.</p>;
  }

  if (entries.length === 0 && projects.length === 0) {
    return (
      <div className="rounded-md border-2 border-line-soft p-4">
        <p className="text-control font-bold">Nothing saved yet</p>
        <p className="mt-1 text-ink-2">
          Open a calculator, tap Save to history and pick a project. Saved results stay on this
          device and reopen with their inputs.
        </p>
        <Link
          href="/"
          className="control mt-4 flex min-h-14 items-center justify-center rounded-md border-2 border-line bg-ink px-4 text-control font-bold text-bg"
        >
          Browse calculators
        </Link>
      </div>
    );
  }

  const filter = resolveFilter(chosen, projects);
  const shown = filterEntries(entries, filter, projects);
  const counts = countEntries(entries, projects);
  const open = typeof filter === "number" ? projects.find((project) => project.id === filter) : undefined;

  const choose = (value: string) => {
    setChosen(value === "all" || value === "none" ? value : Number(value));
    setConfirming(false);
    setDeleting(null);
    setFailure(null);
  };

  const remove = async (entry: HistoryEntry) => {
    try {
      await db.history.delete(entry.id);
      setFailure(null);
    } catch {
      setFailure(`Could not delete the calculation. ${STORAGE_FAILED}`);
    }
    setDeleting(null);
  };

  /** Back out of the question and hand focus back to the bin that asked it. */
  const keep = (entry: HistoryEntry) => {
    flushSync(() => setDeleting(null));
    document.getElementById(binId(entry))?.focus();
  };

  const move = async (entry: HistoryEntry, project: Project | null) => {
    try {
      await moveEntry(entry.id, project?.id ?? null);
      setFailure(null);
    } catch {
      setFailure(`Could not move the calculation. ${STORAGE_FAILED}`);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {projects.length > 0 && (
        <SelectField
          label="Project"
          value={String(filter)}
          onChange={choose}
          options={[
            { value: "all", label: `All (${entries.length})` },
            ...sortProjects(projects, null).map((project) => ({
              value: String(project.id),
              label: `${project.name} (${counts.byProject.get(project.id) ?? 0})`,
            })),
            { value: "none", label: `No project (${counts.none})` },
          ]}
        />
      )}
      {open && (
        <ProjectTools
          key={open.id}
          project={open}
          projects={projects}
          count={counts.byProject.get(open.id) ?? 0}
          onDeleted={() => setChosen("all")}
        />
      )}

      {shown.length === 0 ? (
        <p className="text-ink-2">
          {filter === "all" ? "No saved calculations yet." : "No saved calculations here yet."}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {shown.map((entry) => {
            const project = projectOf(entry, projects);
            return (
              <li key={entry.id} className="overflow-hidden rounded-md border-2 border-line">
                <button
                  type="button"
                  onClick={() => reopen(entry)}
                  className="flex min-h-[4.5rem] w-full items-center gap-3 px-3.5 py-2.5 text-left focus-visible:-outline-offset-3 active:bg-surface"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-control font-bold">{entry.title}</span>
                    <span className="block font-mono text-label font-semibold">{entry.summary}</span>
                    <span className="block text-caption text-ink-2">{when(entry.ts)}</span>
                  </span>
                  <ChevronRight aria-hidden="true" className="size-6 shrink-0" />
                </button>
                {deleting === entry.id ? (
                  <div
                    role="group"
                    aria-label={`Delete ${entry.title}, saved ${when(entry.ts)}?`}
                    className="flex flex-col gap-2 border-t-2 border-line-soft p-3"
                  >
                    <p className="text-label font-semibold">Delete this calculation?</p>
                    <div className="grid grid-cols-2 gap-2">
                      <Button variant="solid" onClick={() => remove(entry)}>
                        Delete
                      </Button>
                      {/* Focus lands on the safe answer. */}
                      <Button autoFocus onClick={() => keep(entry)}>
                        Keep
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-stretch border-t-2 border-line-soft">
                    <button
                      type="button"
                      onClick={() => setMoving(entry)}
                      aria-label={`Move ${entry.title}, saved ${when(entry.ts)}. Now in ${project?.name ?? "no project"}`}
                      className="flex min-h-12 min-w-0 flex-1 items-center gap-2.5 px-3.5 py-2 text-left text-label font-semibold focus-visible:-outline-offset-3 active:bg-surface"
                    >
                      <FolderInput aria-hidden="true" className="size-5 shrink-0" />
                      <span className="min-w-0 break-words">{project?.name ?? "No project"}</span>
                    </button>
                    <button
                      type="button"
                      id={binId(entry)}
                      onClick={() => setDeleting(entry.id)}
                      aria-label={`Delete ${entry.title}, saved ${when(entry.ts)}`}
                      className="flex w-14 shrink-0 items-center justify-center border-l-2 border-line-soft focus-visible:-outline-offset-3 active:bg-surface"
                    >
                      <Trash2 aria-hidden="true" className="size-5" />
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {/* Always present so a failure is announced; pulled up while empty to leave no gap. */}
      <p role="status" className={`text-label font-semibold text-danger ${failure ? "" : "-mt-4"}`}>
        {failure}
      </p>

      {shown.length > 0 &&
        (confirming ? (
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="solid"
              onClick={() => {
                db.history.bulkDelete(shown.map((entry) => entry.id));
                setConfirming(false);
              }}
            >
              Delete all {shown.length}
            </Button>
            <Button onClick={() => setConfirming(false)}>Keep them</Button>
          </div>
        ) : (
          <Button onClick={() => setConfirming(true)}>
            {filter === "all" ? "Clear history" : "Clear this list"}
          </Button>
        ))}

      {moving && (
        <ProjectSheet
          heading="Move to project"
          confirmLabel="Move"
          projects={projects}
          initial={projectOf(moving, projects)?.id ?? null}
          onConfirm={(project) => move(moving, project)}
          onClose={() => setMoving(null)}
        />
      )}
    </div>
  );
}

/** Rename or delete the project the list is filtered to. */
function ProjectTools({
  project,
  projects,
  count,
  onDeleted,
}: {
  project: Project;
  projects: readonly Project[];
  /** Saved calculations in the project */
  count: number;
  onDeleted: () => void;
}) {
  const [mode, setMode] = useState<"idle" | "rename" | "delete">("idle");
  const [name, setName] = useState(project.name);
  const [problem, setProblem] = useState<string | null>(null);

  const rename = async (event: FormEvent) => {
    event.preventDefault();
    const issue = nameProblem(name, projects, project.id);
    if (issue) {
      setProblem(issue);
      return;
    }
    try {
      await renameProject(project.id, name);
      setMode("idle");
    } catch {
      setProblem(`Could not rename the project. ${STORAGE_FAILED}`);
    }
  };

  const remove = async (withSaves: boolean) => {
    try {
      await deleteProject(project.id, withSaves);
      if (readCurrentProject() === project.id) writeCurrentProject(null);
      onDeleted();
    } catch {
      setProblem(`Could not delete the project. ${STORAGE_FAILED}`);
    }
  };

  if (mode === "rename") {
    return (
      <form onSubmit={rename} className="flex flex-col gap-2">
        <TextField
          label="Project name"
          value={name}
          onChange={(value) => {
            setName(value);
            setProblem(null);
          }}
          error={problem}
          maxLength={NAME_LIMIT}
          autoFocus
        />
        <div className="grid grid-cols-2 gap-2">
          <Button variant="solid" type="submit">
            Save name
          </Button>
          <Button onClick={() => setMode("idle")}>Cancel</Button>
        </div>
      </form>
    );
  }

  if (mode === "delete") {
    return (
      <div className="flex flex-col gap-2">
        <p className="font-semibold">
          Delete {project.name}?
          {count > 0 &&
            ` It holds ${calculations(count)}. The ones you keep move to No project.`}
        </p>
        {count > 0 ? (
          <>
            <Button variant="solid" onClick={() => remove(false)}>
              Delete project, keep its {calculations(count)}
            </Button>
            <Button onClick={() => remove(true)}>
              Delete project and its {calculations(count)}
            </Button>
          </>
        ) : (
          <Button variant="solid" onClick={() => remove(false)}>
            Delete project
          </Button>
        )}
        <Button onClick={() => setMode("idle")}>Cancel</Button>
        {problem && (
          <p role="alert" className="text-label font-semibold text-danger">
            {problem}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-2">
      <Button
        onClick={() => {
          setName(project.name);
          setProblem(null);
          setMode("rename");
        }}
      >
        Rename
      </Button>
      <Button
        onClick={() => {
          setProblem(null);
          setMode("delete");
        }}
      >
        Delete project
      </Button>
    </div>
  );
}
