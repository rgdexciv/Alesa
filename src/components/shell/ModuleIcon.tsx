import { BrickWall, Mountain, Ruler, Waves, type LucideProps } from "lucide-react";
import type { Module } from "@/lib/modules";

/** I-beam cross-section, drawn to sit beside the Lucide set (24 px grid, 2 px stroke). */
function BeamSection(props: LucideProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={24}
      height={24}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M5 4h14v3h-5v10h5v3H5v-3h5V7H5z" />
    </svg>
  );
}

const ICONS = {
  concrete: BrickWall,
  structural: BeamSection,
  earthwork: Mountain,
  hydraulics: Waves,
  survey: Ruler,
} satisfies Record<Module["id"], unknown>;

/** Decorative: always sits next to the module's name. */
export function ModuleIcon({ id, className }: { id: Module["id"]; className?: string }) {
  const Icon = ICONS[id];
  return <Icon aria-hidden="true" className={className} />;
}
