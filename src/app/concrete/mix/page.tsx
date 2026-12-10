import type { Metadata } from "next";
import { MixCalculator } from "@/components/calculators/MixCalculator";

export const metadata: Metadata = { title: "Concrete mix estimator" };

export default function Page() {
  return <MixCalculator />;
}
