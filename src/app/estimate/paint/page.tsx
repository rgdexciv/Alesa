import type { Metadata } from "next";
import { PaintCalculator } from "@/components/calculators/PaintCalculator";

export const metadata: Metadata = { title: "Painting" };

export default function Page() {
  return <PaintCalculator />;
}
