"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";

const HOLD_MS = 5000;
const FADE_MS = 350;
const REDUCED = "(prefers-reduced-motion: reduce)";

function subscribeReduced(notify: () => void) {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}

/**
 * Footer line that swaps to the next note every five seconds with a cross-fade.
 * It has a pause control because it changes on its own, and it starts paused
 * for people who ask their device for reduced motion.
 */
export function RotatingNote({ lines }: { lines: string[] }) {
  const reducedMotion = useSyncExternalStore(
    subscribeReduced,
    () => window.matchMedia(REDUCED).matches,
    () => false,
  );
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState(true);
  const [choice, setChoice] = useState<boolean | null>(null);
  const paused = choice ?? reducedMotion;

  useEffect(() => {
    if (paused || lines.length < 2) return;
    let swap: ReturnType<typeof setTimeout>;
    const tick = setInterval(() => {
      setShown(false);
      swap = setTimeout(() => {
        setIndex((current) => (current + 1) % lines.length);
        setShown(true);
      }, FADE_MS);
    }, HOLD_MS);
    return () => {
      clearInterval(tick);
      clearTimeout(swap);
    };
  }, [paused, lines.length]);

  return (
    <div className="mt-8 flex items-start gap-3 border-t-2 border-line-soft pt-4">
      {/* Height of three lines is reserved so the page does not jump as notes change. */}
      <p
        className={`min-h-[4.1em] min-w-0 flex-1 text-label text-ink-2 transition-opacity ease-out motion-reduce:transition-none ${
          shown ? "opacity-100" : "opacity-0"
        }`}
        style={{ transitionDuration: `${FADE_MS}ms` }}
      >
        {lines[index]}
      </p>
      <button
        type="button"
        onClick={() => setChoice(!paused)}
        aria-label={paused ? "Resume the changing notes" : "Pause the changing notes"}
        className="flex size-11 shrink-0 items-center justify-center rounded-md border-2 border-line transition-transform duration-100 active:scale-95 active:bg-surface"
      >
        {paused ? (
          <Play aria-hidden="true" className="size-5" />
        ) : (
          <Pause aria-hidden="true" className="size-5" />
        )}
      </button>
    </div>
  );
}
