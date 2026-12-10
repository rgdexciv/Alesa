import type { Metadata } from "next";
import { TraverseCalculator } from "@/components/calculators/TraverseCalculator";

export const metadata: Metadata = { title: "Traverse and lot area" };

export default function Page() {
  return <TraverseCalculator />;
}
