import { House } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { HistoryList } from "@/components/calculators/HistoryList";
import { ThemeToggle } from "@/components/shell/ThemeToggle";

export const metadata: Metadata = { title: "Saved calculations" };

export default function HistoryPage() {
  return (
    <>
      <header className="mx-auto flex w-full max-w-xl items-center gap-3 px-4 pt-[calc(var(--safe-top)+0.75rem)]">
        <Link
          href="/"
          aria-label="Home, all calculators"
          className="control flex size-14 shrink-0 items-center justify-center rounded-md border-2 border-line transition-transform duration-100 active:scale-95 active:bg-surface"
        >
          <House aria-hidden="true" className="size-6" />
        </Link>
        <p className="min-w-0 flex-1 text-control font-bold">History</p>
        <ThemeToggle />
      </header>
      <main className="mx-auto w-full max-w-xl px-4 pb-8">
        <h1 className="mb-3 mt-4 text-title font-bold">Saved calculations</h1>
        <HistoryList />
      </main>
    </>
  );
}
