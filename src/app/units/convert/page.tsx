import type { Metadata } from "next";
import { UnitConverter } from "@/components/calculators/UnitConverter";

export const metadata: Metadata = { title: "Unit converter" };

export default function Page() {
  return <UnitConverter />;
}
