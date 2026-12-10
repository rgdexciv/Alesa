import type { Metadata } from "next";
import { GradientConverter } from "@/components/calculators/GradientConverter";

export const metadata: Metadata = { title: "Gradient converter" };

export default function Page() {
  return <GradientConverter />;
}
