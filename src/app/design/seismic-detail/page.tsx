import type { Metadata } from "next";
import { SeismicDetailing } from "@/components/calculators/SeismicDetailing";

export const metadata: Metadata = { title: "Seismic detailing" };

export default function Page() {
  return <SeismicDetailing />;
}
