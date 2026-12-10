/**
 * Route registry. A section is one route folder and one heading on the home
 * screen. A tab is one slot on the bottom bar and groups related sections.
 */

export interface Tool {
  slug: string;
  /** Label on the section's switcher */
  short: string;
  /** Page heading */
  name: string;
  /** One line on the home screen */
  blurb: string;
}

export type SectionId =
  | "concrete"
  | "estimate"
  | "structural"
  | "design"
  | "earthwork"
  | "hydraulics"
  | "survey"
  | "units";

export interface Section {
  id: SectionId;
  name: string;
  tools: Tool[];
}

export type TabId = "estimate" | "structure" | "site" | "survey" | "units";

export interface Tab {
  id: TabId;
  label: string;
  sections: SectionId[];
}

export const SECTIONS: Section[] = [
  {
    id: "concrete",
    name: "Concrete & Masonry",
    tools: [
      {
        slug: "mix",
        short: "Mix",
        name: "Concrete mix estimator",
        blurb: "Cement bags, sand and gravel by class AA, A, B and C",
      },
      {
        slug: "lap",
        short: "Lap",
        name: "Rebar lap splices",
        blurb: "Lap and development lengths to NSCP 2015",
      },
      {
        slug: "block",
        short: "CHB",
        name: "CHB wall estimator",
        blurb: "Blocks, mortar, plaster and rebar for a hollow block wall",
      },
    ],
  },
  {
    id: "estimate",
    name: "Estimating",
    tools: [
      {
        slug: "formworks",
        short: "Forms",
        name: "Formworks",
        blurb: "Plywood and frame lumber for columns, beams and slabs",
      },
      {
        slug: "plaster",
        short: "Plaster",
        name: "Cement plaster",
        blurb: "Cement and sand by area, thickness and class",
      },
      {
        slug: "tiles",
        short: "Tiles",
        name: "Tile work",
        blurb: "Tiles, boxes, adhesive and grout for a floor or wall",
      },
      {
        slug: "paint",
        short: "Paint",
        name: "Painting",
        blurb: "Gallons of primer and topcoat for a surface",
      },
      {
        slug: "roofing",
        short: "Roofing",
        name: "Roofing sheets",
        blurb: "GI or long-span sheets, purlins and ridge roll",
      },
      {
        slug: "tie-wire",
        short: "Tie wire",
        name: "Tie wire",
        blurb: "Kilos of No. 16 wire for rebar ties",
      },
    ],
  },
  {
    id: "structural",
    name: "Structural",
    tools: [
      {
        slug: "beam",
        short: "Beam",
        name: "Beam analysis",
        blurb: "Shear, moment and deflection of a simply supported beam",
      },
      {
        slug: "sections",
        short: "Sections",
        name: "Steel sections",
        blurb: "AISC W and C shapes, JIS H-beams, angle bars, C-purlins",
      },
      {
        slug: "rebar",
        short: "Rebar",
        name: "Rebar weight",
        blurb: "Unit weight in kg/m and total tonnage of a bar list",
      },
    ],
  },
  {
    id: "design",
    name: "NSCP Design",
    tools: [
      {
        slug: "loads",
        short: "Loads",
        name: "Load combinations",
        blurb: "NSCP 2015 strength and allowable stress combinations",
      },
      {
        slug: "rc-beam",
        short: "RC beam",
        name: "RC beam check",
        blurb: "Flexure and shear capacity of a rectangular beam",
      },
      {
        slug: "slab",
        short: "Slab",
        name: "One-way slab",
        blurb: "Minimum thickness, main bars and temperature bars",
      },
      {
        slug: "two-way-slab",
        short: "2-way slab",
        name: "Two-way slab",
        blurb: "Strip moments, bar spacing and thickness by direct design",
      },
      {
        slug: "column",
        short: "Column",
        name: "RC column check",
        blurb: "Axial load with moment, steel ratio and tie spacing",
      },
      {
        slug: "footing",
        short: "Footing",
        name: "Isolated footing",
        blurb: "Size, shear checks and steel for a square footing",
      },
      {
        slug: "seismic",
        short: "Seismic",
        name: "Seismic base shear",
        blurb: "Static force procedure, NSCP 2015 Section 208",
      },
      {
        slug: "seismic-detail",
        short: "Detailing",
        name: "Seismic detailing",
        blurb: "Hoop spacing and limits for special moment frames",
      },
      {
        slug: "wind",
        short: "Wind",
        name: "Wind pressure",
        blurb: "Velocity pressure and wall pressures, NSCP 2015 Section 207",
      },
    ],
  },
  {
    id: "earthwork",
    name: "Earthwork & Geotechnical",
    tools: [
      {
        slug: "cut-fill",
        short: "Cut & fill",
        name: "Cut & fill volumes",
        blurb: "End-area and grid methods for soil volumes",
      },
      {
        slug: "bearing",
        short: "Bearing",
        name: "Soil bearing capacity",
        blurb: "Terzaghi check for strip, square and circular footings",
      },
      {
        slug: "gradient",
        short: "Gradient",
        name: "Gradient converter",
        blurb: "Percent, ratio and degrees for ramps and trenches",
      },
    ],
  },
  {
    id: "hydraulics",
    name: "Hydraulics",
    tools: [
      {
        slug: "manning",
        short: "Manning",
        name: "Manning open channel flow",
        blurb: "Velocity and discharge for channels and pipes",
      },
      {
        slug: "rational",
        short: "Rational",
        name: "Rational method runoff",
        blurb: "Peak surface runoff, Q = C i A, for site drainage",
      },
    ],
  },
  {
    id: "survey",
    name: "Surveying",
    tools: [
      {
        slug: "leveling",
        short: "Leveling",
        name: "Elevation leveling",
        blurb: "Height of instrument, reduced levels and loop check",
      },
      {
        slug: "traverse",
        short: "Traverse",
        name: "Traverse and lot area",
        blurb: "Closure, precision and area by DMD from bearings",
      },
      {
        slug: "horizontal-curve",
        short: "H curve",
        name: "Horizontal curve",
        blurb: "Tangent, length, external and stations of a simple curve",
      },
      {
        slug: "vertical-curve",
        short: "V curve",
        name: "Vertical curve",
        blurb: "Elevations and the high or low point of a parabolic curve",
      },
    ],
  },
  {
    id: "units",
    name: "Units",
    tools: [
      {
        slug: "convert",
        short: "Convert",
        name: "Unit converter",
        blurb: "psi and MPa, feet and metres, and the usual site units",
      },
      {
        slug: "board-feet",
        short: "Board ft",
        name: "Board feet",
        blurb: "Lumber volume and cost by the board foot",
      },
      {
        slug: "lumber",
        short: "Lumber",
        name: "Lumber sizes",
        blurb: "Inch sizes in millimetres, with board feet per piece",
      },
    ],
  },
];

export const TABS: Tab[] = [
  { id: "estimate", label: "Estimate", sections: ["concrete", "estimate"] },
  { id: "structure", label: "Structure", sections: ["structural", "design"] },
  { id: "site", label: "Site", sections: ["earthwork", "hydraulics"] },
  { id: "survey", label: "Survey", sections: ["survey"] },
  { id: "units", label: "Units", sections: ["units"] },
];

export const toolPath = (sectionId: string, slug: string) => `/${sectionId}/${slug}/`;

export function getSection(id: string): Section {
  const found = SECTIONS.find((section) => section.id === id);
  if (!found) throw new Error(`Unknown section: ${id}`);
  return found;
}

/** The tab a section belongs to. */
export function tabOf(sectionId: SectionId): Tab {
  const found = TABS.find((tab) => tab.sections.includes(sectionId));
  if (!found) throw new Error(`Section ${sectionId} is on no tab`);
  return found;
}

export const sectionsOf = (tab: Tab): Section[] => tab.sections.map(getSection);

export const TOOL_COUNT = SECTIONS.reduce((count, section) => count + section.tools.length, 0);
