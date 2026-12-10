import type { Metadata } from "next";
import { HorizontalCurve } from "@/components/calculators/HorizontalCurve";

export const metadata: Metadata = { title: "Horizontal curve" };

export default function Page() {
  return <HorizontalCurve />;
}
