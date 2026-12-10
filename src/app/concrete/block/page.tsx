import type { Metadata } from "next";
import { BlockCalculator } from "@/components/calculators/BlockCalculator";

export const metadata: Metadata = { title: "Block & mortar estimator" };

export default function Page() {
  return <BlockCalculator />;
}
