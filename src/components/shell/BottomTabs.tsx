"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { TABS, getSection, toolPath } from "@/lib/modules";
import { ModuleIcon } from "./ModuleIcon";

export function BottomTabs() {
  const pathname = usePathname();
  const current = pathname.split("/")[1];

  return (
    <nav
      aria-label="Modules"
      className="tabbar fixed inset-x-0 bottom-0 z-30 border-t-2 border-line bg-bg pb-[var(--safe-bottom)] pl-[var(--safe-left)] pr-[var(--safe-right)]"
    >
      <ul className="mx-auto grid h-[var(--tabbar)] max-w-xl grid-cols-5">
        {TABS.map((tab) => {
          const active = tab.sections.some((id) => id === current);
          const first = getSection(tab.sections[0]);
          return (
            <li key={tab.id} className="min-w-0">
              <Link
                href={toolPath(first.id, first.tools[0].slug)}
                aria-current={active ? "true" : undefined}
                className={`control flex h-full flex-col items-center justify-center gap-1 text-caption font-bold transition-colors duration-100 focus-visible:-outline-offset-4 active:bg-surface ${
                  active ? "bg-ink text-bg focus-visible:outline-bg active:bg-ink" : "text-ink"
                }`}
              >
                <ModuleIcon id={tab.id} className="size-6" />
                <span className="max-w-full truncate px-0.5">{tab.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
