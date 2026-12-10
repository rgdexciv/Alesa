import { ChevronRight, History } from "lucide-react";
import Link from "next/link";
import { BrandMark } from "@/components/shell/BrandMark";
import { ModuleIcon } from "@/components/shell/ModuleIcon";
import { RotatingNote } from "@/components/shell/RotatingNote";
import { ThemeToggle } from "@/components/shell/ThemeToggle";
import { SECTIONS, TOOL_COUNT, toolPath } from "@/lib/modules";

/** Footer notes, shown one at a time. */
const NOTES = [
  "If it collapses, don’t call us. We’re offline.",
  "This app never passed the board exam. You did. Act like it.",
  "If anyone asks, you and this app have never met.",
  "Orange looks great on a safety vest. Less great in a mugshot.",
  "Blaming the calculator stopped working in Grade 4.",
  "“Pwede na ’yan” is not in the NSCP.",
  "If it cracks, the whole barangay will know before you do.",
  `This app has ${TOOL_COUNT} calculators and zero bail money.`,
  "We’ll help with the math. We’re busy on the day of the hearing.",
  "The foreman said it’s fine. The foreman isn’t signing it.",
];

export default function Home() {
  return (
    <>
      <header className="mx-auto flex w-full max-w-xl items-center gap-3 px-4 pt-[calc(var(--safe-top)+0.75rem)]">
        <BrandMark className="size-14 shrink-0" />
        <p className="min-w-0 flex-1 text-title font-bold">Alesa</p>
        <Link
          href="/history/"
          aria-label="Saved calculations"
          className="control flex size-14 shrink-0 items-center justify-center rounded-md border-2 border-line transition-transform duration-100 active:scale-95 active:bg-surface"
        >
          <History aria-hidden="true" className="size-6" />
        </Link>
        <ThemeToggle />
      </header>

      <main className="mx-auto w-full max-w-xl px-4 pb-8">
        <h1 className="mt-6 text-center text-display font-bold text-balance">
          Civil engineering calculators for site
        </h1>
        <p className="mt-2 text-center text-pretty text-ink-2">
          Your ex might forgive you. Concrete won’t. {TOOL_COUNT} calculators for every load
          except emotional baggage. Zero signal. Zero excuses. Zero overtime.
        </p>

        {SECTIONS.map((module) => (
          <section key={module.id} aria-labelledby={`module-${module.id}`} className="mt-7">
            <h2
              id={`module-${module.id}`}
              className="mb-2 flex items-center gap-2 text-control font-bold"
            >
              <ModuleIcon id={module.id} className="size-6" />
              {module.name}
            </h2>
            <ul className="flex flex-col gap-2">
              {module.tools.map((tool) => (
                <li key={tool.slug}>
                  <Link
                    href={toolPath(module.id, tool.slug)}
                    className="control flex min-h-[4.5rem] items-center gap-3 rounded-md border-2 border-line px-3.5 py-2.5 transition-transform duration-100 active:scale-[0.98] active:bg-surface"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-control font-bold">{tool.name}</span>
                      <span className="block text-label text-ink-2">{tool.blurb}</span>
                    </span>
                    <ChevronRight aria-hidden="true" className="size-6 shrink-0" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}

        <RotatingNote lines={NOTES} />
      </main>
    </>
  );
}
