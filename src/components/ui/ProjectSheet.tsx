"use client";

import { Plus } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { createProject } from "@/lib/db";
import { NAME_LIMIT, nameProblem, sortProjects, type Project } from "@/lib/projects";
import { Button } from "./Button";
import { TextField } from "./TextField";

interface ProjectSheetProps {
  heading: string;
  /** Label of the main button, e.g. "Save". */
  confirmLabel: string;
  /** Every project, already loaded, so the list is complete when the sheet opens. */
  projects: readonly Project[];
  /** Project selected when the sheet opens, listed first and tagged "Current". Null for none. */
  initial: number | null;
  /** Called with the chosen project, or null for no project. The sheet closes when it settles. */
  onConfirm: (project: Project | null) => void | Promise<unknown>;
  onClose: () => void;
}

type Choice = "none" | "new" | number;

/**
 * Modal that asks which project a save belongs to: an existing one, none, or a
 * new one named on the spot. Mount it to open it; it calls `onClose` when done.
 */
export function ProjectSheet({
  heading,
  confirmLabel,
  projects,
  initial,
  onConfirm,
  onClose,
}: ProjectSheetProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  const group = useId();
  const [choice, setChoice] = useState<Choice>(initial ?? "none");
  const [name, setName] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const node = dialog.current;
    if (node && !node.open) node.showModal();
  }, []);

  // A remembered project may have been deleted since.
  const selected: Choice =
    typeof choice === "number" && !projects.some((project) => project.id === choice)
      ? "none"
      : choice;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;

    let project: Project | null = null;
    if (selected === "new") {
      const issue = nameProblem(name, projects);
      if (issue) {
        setProblem(issue);
        return;
      }
      setBusy(true);
      try {
        project = await createProject(name);
      } catch {
        setProblem("Could not create the project. Storage may be full or blocked.");
        setBusy(false);
        return;
      }
    } else if (selected !== "none") {
      project = projects.find((candidate) => candidate.id === selected) ?? null;
    }

    setBusy(true);
    try {
      await onConfirm(project);
    } finally {
      dialog.current?.close();
    }
  };

  return (
    <dialog
      ref={dialog}
      aria-labelledby={headingId}
      onClose={onClose}
      // The dialog has no padding, so a click on the element itself is on the backdrop.
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      className="mx-auto mb-auto mt-[8dvh] w-[calc(100%-2rem)] max-w-md rounded-md border-2 border-line bg-bg p-0 text-ink backdrop:bg-black/60"
    >
      <form onSubmit={submit} className="flex max-h-[84dvh] flex-col">
        <h2 id={headingId} className="px-4 pb-2 pt-4 text-title font-bold">
          {heading}
        </h2>
        <div
          role="radiogroup"
          aria-labelledby={headingId}
          className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain px-4 py-2"
        >
          {sortProjects(projects, initial).map((project) => (
            <Option
              key={project.id}
              group={group}
              checked={selected === project.id}
              onSelect={() => setChoice(project.id)}
            >
              <span className="min-w-0 flex-1 break-words">{project.name}</span>
              {project.id === initial && (
                <span className="shrink-0 text-caption font-semibold">Current</span>
              )}
            </Option>
          ))}
          <Option group={group} checked={selected === "none"} onSelect={() => setChoice("none")}>
            No project
          </Option>
          <Option group={group} checked={selected === "new"} onSelect={() => setChoice("new")}>
            <Plus aria-hidden="true" className="size-5 shrink-0" />
            New project
          </Option>
          {selected === "new" && (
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
          )}
        </div>
        <div className="grid grid-cols-2 gap-2 px-4 pb-4 pt-2">
          <Button variant="solid" type="submit" disabled={busy}>
            {confirmLabel}
          </Button>
          <Button onClick={() => dialog.current?.close()}>Cancel</Button>
        </div>
      </form>
    </dialog>
  );
}

/** One row of the list: a large key over a native radio, inverted when selected. */
function Option({
  group,
  checked,
  onSelect,
  children,
}: {
  group: string;
  checked: boolean;
  onSelect: () => void;
  children: ReactNode;
}) {
  return (
    <label className="control relative block cursor-pointer">
      <input
        type="radio"
        name={group}
        checked={checked}
        onChange={onSelect}
        className="peer sr-only"
      />
      <span className="flex min-h-14 items-center gap-3 rounded-md border-2 border-line px-3.5 py-2 text-control font-bold transition-transform duration-100 active:scale-[0.98] peer-checked:bg-ink peer-checked:text-bg peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink">
        {children}
      </span>
    </label>
  );
}
