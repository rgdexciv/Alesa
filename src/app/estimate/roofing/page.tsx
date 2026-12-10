import type { Metadata } from "next";
import { RoofingCalculator } from "@/components/calculators/RoofingCalculator";

export const metadata: Metadata = { title: "Roofing sheets" };

export default function Page() {
  return <RoofingCalculator />;
}
