import type { Metadata } from "next";
import { FormworkCalculator } from "@/components/calculators/FormworkCalculator";

export const metadata: Metadata = { title: "Formworks" };

export default function Page() {
  return <FormworkCalculator />;
}
