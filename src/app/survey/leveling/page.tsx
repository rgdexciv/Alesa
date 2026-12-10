import type { Metadata } from "next";
import { LevelingCalculator } from "@/components/calculators/LevelingCalculator";

export const metadata: Metadata = { title: "Elevation leveling" };

export default function Page() {
  return <LevelingCalculator />;
}
