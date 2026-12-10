"use client";

import { ChevronDown, House } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useId } from "react";
import { getSection, sectionsOf, tabOf, toolPath, type SectionId } from "@/lib/modules";
import { ThemeToggle } from "./ThemeToggle";

/** A tab with this many calculators or fewer shows them as keys; more become a picker. */
const MAX_KEYS = 4;

/** Section bar with the way home, plus the switcher between the tab's calculators. */
export function ModuleHeader({ sectionId }: { sectionId: SectionId }) {
  const pathname = usePathname();
  const router = useRouter();
  const pickerId = useId();

  const section = getSection(sectionId);
  const sections = sectionsOf(tabOf(sectionId));
  const tools = sections.flatMap((s) =>
    s.tools.map((tool) => ({ ...tool, href: toolPath(s.id, tool.slug) })),
  );
  const isCurrent = (href: string) => pathname === href || pathname === href.slice(0, -1);
  const currentHref = tools.find((tool) => isCurrent(tool.href))?.href ?? "";

  return (
    <header className="mx-auto w-full max-w-xl px-4 pt-[calc(var(--safe-top)+0.75rem)]">
      <div className="flex items-center gap-3">
        <Link
          href="/"
          aria-label="Home, all calculators"
          className="control flex size-14 shrink-0 items-center justify-center rounded-md border-2 border-line transition-transform duration-100 active:scale-95 active:bg-surface"
        >
          <House aria-hidden="true" className="size-6" />
        </Link>
        <p className="min-w-0 flex-1 text-control font-bold leading-tight">{section.name}</p>
        <ThemeToggle />
      </div>

      {tools.length > MAX_KEYS ? (
        <div className="relative mt-3">
          <label htmlFor={pickerId} className="sr-only">
            Switch calculator
          </label>
          <select
            id={pickerId}
            value={currentHref}
            onChange={(event) => router.push(event.target.value)}
            className="h-14 w-full appearance-none truncate rounded-md border-2 border-line bg-ink pl-3.5 pr-11 text-control font-bold text-bg"
          >
            {sections.map((s) => (
              <optgroup key={s.id} label={s.name}>
                {s.tools.map((tool) => (
                  <option key={tool.slug} value={toolPath(s.id, tool.slug)}>
                    {tool.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <ChevronDown
            aria-hidden="true"
            className="pointer-events-none absolute right-3.5 top-1/2 size-5 -translate-y-1/2 text-bg"
          />
        </div>
      ) : (
        tools.length > 1 && (
          <nav aria-label={`${section.name} calculators`} className="mt-3">
            <ul
              className="grid gap-2"
              style={{ gridTemplateColumns: `repeat(${tools.length}, minmax(0, 1fr))` }}
            >
              {tools.map((tool) => {
                const active = isCurrent(tool.href);
                return (
                  <li key={tool.href}>
                    <Link
                      href={tool.href}
                      aria-current={active ? "page" : undefined}
                      className={`control flex min-h-14 items-center justify-center rounded-md border-2 border-line px-1 text-center text-control font-bold leading-tight transition-transform duration-100 active:scale-[0.97] ${
                        active ? "bg-ink text-bg" : "active:bg-surface"
                      }`}
                    >
                      {tool.short}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        )
      )}
    </header>
  );
}
