import type { Metadata } from "next";
import { LapCalculator } from "@/components/calculators/LapCalculator";

export const metadata: Metadata = { title: "Rebar lap lengths" };

export default function Page() {
  return <LapCalculator />;
}
