import type { ReactNode } from "react";
import { ModuleHeader } from "@/components/shell/ModuleHeader";

export default function SectionLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <ModuleHeader sectionId="earthwork" />
      {children}
    </>
  );
}
