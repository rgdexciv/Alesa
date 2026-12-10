import type { Metadata } from "next";
import { TileCalculator } from "@/components/calculators/TileCalculator";

export const metadata: Metadata = { title: "Tile work" };

export default function Page() {
  return <TileCalculator />;
}
