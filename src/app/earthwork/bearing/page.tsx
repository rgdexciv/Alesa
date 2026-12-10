import type { Metadata } from "next";
import { BearingCalculator } from "@/components/calculators/BearingCalculator";

export const metadata: Metadata = { title: "Soil bearing capacity" };

export default function Page() {
  return <BearingCalculator />;
}
