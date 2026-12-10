import type { Metadata } from "next";
import { BeamCalculator } from "@/components/calculators/BeamCalculator";

export const metadata: Metadata = { title: "Beam analysis" };

export default function Page() {
  return <BeamCalculator />;
}
