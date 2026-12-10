import type { Metadata } from "next";
import { BoardFeet } from "@/components/calculators/BoardFeet";

export const metadata: Metadata = { title: "Board feet" };

export default function Page() {
  return <BoardFeet />;
}
