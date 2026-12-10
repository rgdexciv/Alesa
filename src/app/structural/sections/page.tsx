import type { Metadata } from "next";
import { SectionsBrowser } from "@/components/calculators/SectionsBrowser";

export const metadata: Metadata = { title: "Steel sections" };

export default function Page() {
  return <SectionsBrowser />;
}
