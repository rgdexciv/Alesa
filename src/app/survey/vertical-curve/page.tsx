import type { Metadata } from "next";
import { VerticalCurve } from "@/components/calculators/VerticalCurve";

export const metadata: Metadata = { title: "Vertical curve" };

export default function Page() {
  return <VerticalCurve />;
}
