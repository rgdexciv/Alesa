import type { Metadata } from "next";
import { PlasterCalculator } from "@/components/calculators/PlasterCalculator";

export const metadata: Metadata = { title: "Cement plaster" };

export default function Page() {
  return <PlasterCalculator />;
}
