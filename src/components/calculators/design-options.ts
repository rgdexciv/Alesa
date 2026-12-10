/** Choices shared by the NSCP design screens. */
import { BAR_DIAMETERS, CONCRETE_STRENGTHS, STEEL_GRADES, type SteelGrade } from "@/lib/calc/rebar";

/** Concrete strength f'c, value in MPa. */
export const FC_OPTIONS = CONCRETE_STRENGTHS.map((c) => ({
  value: String(c.mpa),
  label: `${c.mpa} MPa (${c.psi} psi)`,
}));

/** Steel yield strength fy, value in MPa. */
export const FY_OPTIONS = (Object.keys(STEEL_GRADES) as SteelGrade[]).map((grade) => ({
  value: grade,
  label: `${grade} MPa (${STEEL_GRADES[grade].name})`,
}));

/** Bar diameters, value in mm. */
export const BAR_OPTIONS = BAR_DIAMETERS.map((d) => ({ value: String(d), label: `${d} mm` }));

export const fieldGroup = "flex flex-col gap-3 rounded-md border-2 border-line-soft p-3";
export const fieldLegend = "px-1 text-label font-bold";
