import type { Metadata } from "next";
import { WindPressure } from "@/components/calculators/WindPressure";

export const metadata: Metadata = { title: "Wind pressure" };

export default function Page() {
  return <WindPressure />;
}
