import type { Metadata } from "next";
import { LoadCombinations } from "@/components/calculators/LoadCombinations";

export const metadata: Metadata = { title: "Load combinations" };

export default function Page() {
  return <LoadCombinations />;
}
