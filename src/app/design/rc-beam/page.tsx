import type { Metadata } from "next";
import { RcBeamCheck } from "@/components/calculators/RcBeamCheck";

export const metadata: Metadata = { title: "RC beam check" };

export default function Page() {
  return <RcBeamCheck />;
}
