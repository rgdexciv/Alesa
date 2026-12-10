import type { Metadata } from "next";
import { SeismicBaseShear } from "@/components/calculators/SeismicBaseShear";

export const metadata: Metadata = { title: "Seismic base shear" };

export default function Page() {
  return <SeismicBaseShear />;
}
