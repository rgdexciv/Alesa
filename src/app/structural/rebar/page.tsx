import type { Metadata } from "next";
import { RebarWeight } from "@/components/calculators/RebarWeight";

export const metadata: Metadata = { title: "Rebar weight" };

export default function Page() {
  return <RebarWeight />;
}
