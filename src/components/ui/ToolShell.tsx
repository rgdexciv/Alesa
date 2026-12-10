"use client";

import { Check, RotateCcw, Save } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { saveToHistory } from "@/lib/db";
import { Button } from "./Button";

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
  const [saved, setSaved] = useState<"idle" | "saved" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const save = async () => {
    if (!summary) return;
    try {
      await saveToHistory({ path, title, summary, storeKey, state });
      setSaved("saved");
    } catch {
      setSaved("failed");
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setSaved("idle"), 2500);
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
            onClick={save}
            disabled={!summary}
            icon={
              saved === "saved" ? (
                <Check aria-hidden="true" className="size-5" />
              ) : (
                <Save aria-hidden="true" className="size-5" />
              )
            }
          >
            {saved === "saved" ? "Saved" : "Save to history"}
          </Button>
          <Button onClick={onReset} icon={<RotateCcw aria-hidden="true" className="size-5" />}>
            Reset
          </Button>
        </div>
        {/* Empty until there is something to say, so the update is announced. */}
        <p role="status" className="-mt-3 min-h-6 text-label font-semibold">
          {saved === "saved" && "Saved on this device."}
          {saved === "failed" && "Could not save. Storage may be full or blocked."}
        </p>
      </div>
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
