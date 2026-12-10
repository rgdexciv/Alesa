"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

const HOLD_MS = 7000;
const FADE_MS = 350;
const REDUCED = "(prefers-reduced-motion: reduce)";

function subscribeReduced(notify: () => void) {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}

/**
 * Footer line that swaps to the next note every seven seconds with a cross-fade.
 * It stays on the first note for people who ask their device for reduced motion.
 */
export function RotatingNote({ lines }: { lines: string[] }) {
  const reducedMotion = useSyncExternalStore(
    subscribeReduced,
    () => window.matchMedia(REDUCED).matches,
    () => false,
  );
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState(true);

  useEffect(() => {
    if (reducedMotion || lines.length < 2) return;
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
  }, [reducedMotion, lines.length]);

  return (
    // The rule stays put; only the words fade.
    <div className="mt-8 border-t-2 border-line-soft pt-4">
      {/* Height of two lines is reserved so the page does not jump as notes change. */}
      <p
        className={`text-balance text-center text-label text-ink-2 transition-opacity ease-out motion-reduce:transition-none ${
          shown ? "opacity-100" : "opacity-0"
        }`}
        style={{ transitionDuration: `${FADE_MS}ms`, minHeight: "2.75em" }}
      >
        {lines[index]}
      </p>
    </div>
  );
}
