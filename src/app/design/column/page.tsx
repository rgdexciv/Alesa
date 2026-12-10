import type { Metadata } from "next";
import { ColumnCheck } from "@/components/calculators/ColumnCheck";

export const metadata: Metadata = { title: "RC column check" };

export default function Page() {
  return <ColumnCheck />;
}
