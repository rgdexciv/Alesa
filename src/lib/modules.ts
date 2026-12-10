/** Route registry: five modules, each a folder of calculator routes. */

export interface Tool {
  slug: string;
  /** Label on the module's switcher */
  short: string;
  /** Page heading */
  name: string;
  /** One line on the home screen */
  blurb: string;
}

export interface Module {
  id: "concrete" | "structural" | "earthwork" | "hydraulics" | "survey";
  /** Label on the bottom tab */
  tab: string;
  name: string;
  tools: Tool[];
}

export const MODULES: Module[] = [
  {
    id: "concrete",
    tab: "Concrete",
    name: "Concrete & Masonry",
    tools: [
      {
        slug: "mix",
        short: "Mix",
        name: "Mix volume estimator",
        blurb: "Cement bags, sand and gravel for M15, M20 and M25",
      },
      {
        slug: "lap",
        short: "Lap",
        name: "Rebar lap lengths",
        blurb: "Splice and development length by bar, concrete and steel",
      },
      {
        slug: "block",
        short: "Block",
        name: "Block & mortar estimator",
        blurb: "Units per m², mortar and wastage for a wall",
      },
    ],
  },
  {
    id: "structural",
    tab: "Structure",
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
        blurb: "IPE, HE and UPN dimensions, areas and inertias",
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
    id: "earthwork",
    tab: "Earth",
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
    tab: "Hydro",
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
    tab: "Survey",
    name: "Surveying",
    tools: [
      {
        slug: "leveling",
        short: "Leveling",
        name: "Elevation leveling",
        blurb: "Height of instrument, reduced levels and loop check",
      },
    ],
  },
];

export const toolPath = (moduleId: string, slug: string) => `/${moduleId}/${slug}/`;

export function getModule(id: string): Module {
  const found = MODULES.find((m) => m.id === id);
  if (!found) throw new Error(`Unknown module: ${id}`);
  return found;
}

export function getTool(moduleId: string, slug: string): Tool {
  const found = getModule(moduleId).tools.find((t) => t.slug === slug);
  if (!found) throw new Error(`Unknown tool: ${moduleId}/${slug}`);
  return found;
}
