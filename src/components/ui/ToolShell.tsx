"use client";

import { Check, RotateCcw, Save } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { db, saveToHistory } from "@/lib/db";
import type { Project } from "@/lib/projects";
import { readCurrentProject, writeCurrentProject } from "@/lib/store";
import { Button } from "./Button";
import { ProjectSheet } from "./ProjectSheet";

interface ToolShellProps {
  title: string;
  /** Route of this calculator, used when saving. */
  path: string;
  storeKey: string;
  state: object;
  /** One-line result for the history list; null while inputs are incomplete. */
  summary: string | null;
  onReset: () => void;
  hero: ReactNode;
  children: ReactNode;
}

/** Page frame shared by every calculator: heading, sticky result, inputs, save bar. */
export function ToolShell({
  title,
  path,
  storeKey,
  state,
  summary,
  onReset,
  hero,
  children,
}: ToolShellProps) {
  /** Set while the user picks a project: every project, and the one last saved to. */
  const [choosing, setChoosing] = useState<{ projects: Project[]; current: number | null } | null>(
    null,
  );
  const [outcome, setOutcome] = useState<{ ok: boolean; text: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const choose = async () => {
    let projects: Project[] = [];
    try {
      projects = await db.projects.toArray();
    } catch {
      // Storage blocked: the sheet still opens, and the save reports the failure.
    }
    setChoosing({ projects, current: readCurrentProject() });
  };

  const save = async (project: Project | null) => {
    if (!summary) return;
    try {
      await saveToHistory({
        path,
        title,
        summary,
        storeKey,
        state,
        ...(project && { projectId: project.id }),
      });
      writeCurrentProject(project?.id ?? null);
      setOutcome({
        ok: true,
        text: project ? `Saved to ${project.name}.` : "Saved on this device.",
      });
    } catch {
      setOutcome({ ok: false, text: "Could not save. Storage may be full or blocked." });
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOutcome(null), 2500);
  };

  return (
    <main className="mx-auto w-full max-w-xl px-4 pb-8">
      <h1 className="mb-1 mt-4 text-title font-bold">{title}</h1>
      {hero}
      <div className="mt-3 flex flex-col gap-5">
        {children}
        <div className="grid grid-cols-[1fr_auto] gap-2">
          <Button
            variant="solid"
            onClick={choose}
            disabled={!summary}
            icon={
              outcome?.ok ? (
                <Check aria-hidden="true" className="size-5" />
              ) : (
                <Save aria-hidden="true" className="size-5" />
              )
            }
          >
            {outcome?.ok ? "Saved" : "Save to history"}
          </Button>
          <Button onClick={onReset} icon={<RotateCcw aria-hidden="true" className="size-5" />}>
            Reset
          </Button>
        </div>
        {/* Empty until there is something to say, so the update is announced. */}
        <p role="status" className="-mt-3 min-h-6 text-label font-semibold">
          {outcome?.text}
        </p>
      </div>
      {choosing && (
        <ProjectSheet
          heading="Save to project"
          confirmLabel="Save"
          projects={choosing.projects}
          initial={choosing.current}
          onConfirm={save}
          onClose={() => setChoosing(null)}
        />
      )}
    </main>
  );
}

/** Two fields side by side. */
export function FieldRow({ children, columns = 2 }: { children: ReactNode; columns?: 2 | 3 }) {
  return (
    <div className={`grid items-start gap-3 ${columns === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
      {children}
    </div>
  );
}
