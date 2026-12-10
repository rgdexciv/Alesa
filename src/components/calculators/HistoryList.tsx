"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { ChevronRight, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { db, type HistoryEntry } from "@/lib/db";
import { writeToolState } from "@/lib/store";
import { Button } from "../ui/Button";

const when = (ts: number) =>
  new Date(ts).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

export function HistoryList() {
  const router = useRouter();
  const entries = useLiveQuery(() => db.history.orderBy("ts").reverse().toArray(), []);
  const [confirming, setConfirming] = useState(false);

  /** Put the saved inputs back into the calculator, then open it. */
  const reopen = (entry: HistoryEntry) => {
    writeToolState(entry.storeKey, entry.state);
    router.push(entry.path);
  };

  if (!entries) {
    return <p className="text-ink-2">Loading saved calculations.</p>;
  }

  if (entries.length === 0) {
    return (
      <div className="rounded-md border-2 border-line-soft p-4">
        <p className="text-control font-bold">Nothing saved yet</p>
        <p className="mt-1 text-ink-2">
          Open a calculator and tap Save to history. Saved results stay on this device and
          reopen with their inputs.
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

  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col gap-2">
        {entries.map((entry) => (
          <li key={entry.id} className="flex items-stretch gap-2">
            <button
              type="button"
              onClick={() => reopen(entry)}
              className="flex min-h-[4.5rem] min-w-0 flex-1 items-center gap-3 rounded-md border-2 border-line px-3.5 py-2.5 text-left transition-transform duration-100 active:scale-[0.98] active:bg-surface"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-control font-bold">{entry.title}</span>
                <span className="block font-mono text-label font-semibold">{entry.summary}</span>
                <span className="block text-caption text-ink-2">{when(entry.ts)}</span>
              </span>
              <ChevronRight aria-hidden="true" className="size-6 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => db.history.delete(entry.id)}
              aria-label={`Delete ${entry.title}, saved ${when(entry.ts)}`}
              className="flex w-14 shrink-0 items-center justify-center rounded-md border-2 border-line active:bg-surface"
            >
              <Trash2 aria-hidden="true" className="size-5" />
            </button>
          </li>
        ))}
      </ul>

      {confirming ? (
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="solid"
            onClick={() => {
              db.history.clear();
              setConfirming(false);
            }}
          >
            Delete all {entries.length}
          </Button>
          <Button onClick={() => setConfirming(false)}>Keep them</Button>
        </div>
      ) : (
        <Button onClick={() => setConfirming(true)}>Clear history</Button>
      )}
    </div>
  );
}
