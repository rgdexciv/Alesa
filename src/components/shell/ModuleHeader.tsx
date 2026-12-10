"use client";

import { House } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { getModule, toolPath, type Module } from "@/lib/modules";
import { ThemeToggle } from "./ThemeToggle";

/** Module bar with the way home, plus the switcher between the module's calculators. */
export function ModuleHeader({ moduleId }: { moduleId: Module["id"] }) {
  const pathname = usePathname();
  const current = getModule(moduleId);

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
        <p className="min-w-0 flex-1 text-control font-bold leading-tight">{current.name}</p>
        <ThemeToggle />
      </div>

      {current.tools.length > 1 && (
        <nav aria-label={`${current.name} calculators`} className="mt-3">
          <ul
            className="grid gap-2"
            style={{ gridTemplateColumns: `repeat(${current.tools.length}, minmax(0, 1fr))` }}
          >
            {current.tools.map((tool) => {
              const href = toolPath(current.id, tool.slug);
              const active = pathname === href || pathname === href.slice(0, -1);
              return (
                <li key={tool.slug}>
                  <Link
                    href={href}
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
      )}
    </header>
  );
}
