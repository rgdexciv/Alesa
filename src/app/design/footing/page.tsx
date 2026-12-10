import type { Metadata } from "next";
import { FootingDesign } from "@/components/calculators/FootingDesign";

export const metadata: Metadata = { title: "Isolated footing" };

export default function Page() {
  return <FootingDesign />;
}
