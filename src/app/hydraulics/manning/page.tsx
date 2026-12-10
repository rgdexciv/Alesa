import type { Metadata } from "next";
import { ManningCalculator } from "@/components/calculators/ManningCalculator";

export const metadata: Metadata = { title: "Manning open channel flow" };

export default function Page() {
  return <ManningCalculator />;
}
