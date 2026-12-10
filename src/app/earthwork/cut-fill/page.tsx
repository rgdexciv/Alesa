import type { Metadata } from "next";
import { CutFillCalculator } from "@/components/calculators/CutFillCalculator";

export const metadata: Metadata = { title: "Cut & fill volumes" };

export default function Page() {
  return <CutFillCalculator />;
}
