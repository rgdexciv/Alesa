"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MODULES, toolPath } from "@/lib/modules";
import { ModuleIcon } from "./ModuleIcon";

export function BottomTabs() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Modules"
      className="tabbar fixed inset-x-0 bottom-0 z-30 border-t-2 border-line bg-bg pb-[var(--safe-bottom)] pl-[var(--safe-left)] pr-[var(--safe-right)]"
    >
      <ul className="mx-auto grid h-[var(--tabbar)] max-w-xl grid-cols-5">
        {MODULES.map((module) => {
          const active = pathname.startsWith(`/${module.id}/`);
          return (
            <li key={module.id} className="min-w-0">
              <Link
                href={toolPath(module.id, module.tools[0].slug)}
                aria-current={active ? "page" : undefined}
                className={`control flex h-full flex-col items-center justify-center gap-1 text-caption font-bold transition-colors duration-100 focus-visible:-outline-offset-4 active:bg-surface ${
                  active ? "bg-ink text-bg focus-visible:outline-bg active:bg-ink" : "text-ink"
                }`}
              >
                <ModuleIcon id={module.id} className="size-6" />
                <span className="max-w-full truncate px-0.5">{module.tab}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
