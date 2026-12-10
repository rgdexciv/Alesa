import type { Metadata } from "next";
import { MixCalculator } from "@/components/calculators/MixCalculator";

export const metadata: Metadata = { title: "Mix volume estimator" };

export default function Page() {
  return <MixCalculator />;
}
