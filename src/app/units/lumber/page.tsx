import type { Metadata } from "next";
import { LumberSizes } from "@/components/calculators/LumberSizes";

export const metadata: Metadata = { title: "Lumber sizes" };

export default function Page() {
  return <LumberSizes />;
}
