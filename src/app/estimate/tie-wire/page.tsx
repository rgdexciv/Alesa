import type { Metadata } from "next";
import { TieWireCalculator } from "@/components/calculators/TieWireCalculator";

export const metadata: Metadata = { title: "Tie wire" };

export default function Page() {
  return <TieWireCalculator />;
}
