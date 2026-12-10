import type { ReactNode } from "react";
import { ModuleHeader } from "@/components/shell/ModuleHeader";

export default function ModuleLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <ModuleHeader moduleId="hydraulics" />
      {children}
    </>
  );
}
