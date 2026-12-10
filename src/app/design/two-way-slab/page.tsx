import type { Metadata } from "next";
import { TwoWaySlab } from "@/components/calculators/TwoWaySlab";

export const metadata: Metadata = { title: "Two-way slab" };

export default function Page() {
  return <TwoWaySlab />;
}
