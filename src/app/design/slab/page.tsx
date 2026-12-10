import type { Metadata } from "next";
import { SlabDesign } from "@/components/calculators/SlabDesign";

export const metadata: Metadata = { title: "One-way slab" };

export default function Page() {
  return <SlabDesign />;
}
