import type { Metadata } from "next";
import { RationalCalculator } from "@/components/calculators/RationalCalculator";

export const metadata: Metadata = { title: "Rational method runoff" };

export default function Page() {
  return <RationalCalculator />;
}
