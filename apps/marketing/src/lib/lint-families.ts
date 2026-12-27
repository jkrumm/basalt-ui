/**
 * The package's lint rules (facts.json) grouped by what they guard, for the article on what a linter can refuse. The
 * grouping is this site's, the ids and their number are the package's: a rule no family names fails the build.
 */
import facts from "../data/facts.json";

type Family = { name: string; example: string; ids: readonly string[] };

const FAMILIES: readonly Family[] = [
  {
    name: "Spacing and layout",
    example: "a margin where the parent should own the gap",
    ids: [
      "app-spacing",
      "page-root",
      "raw-scroll",
      "logical-properties",
      "viewport-keyed",
      "tw-off-law",
    ],
  },
  {
    name: "Color, type and motion",
    example: "a hex value, a status color used as text",
    ids: [
      "color-literal",
      "short-hex",
      "fixed-color",
      "dark-fork",
      "status-fill-as-text",
      "gradient-text",
      "no-eyebrow",
      "motion-literal",
      "motion-off-scale",
    ],
  },
  {
    name: "States and data",
    example: "data ?? [] that hides a failed query",
    ids: ["data-primitive", "query-home", "router-search", "format-home"],
  },
  {
    name: "Controls and accessibility",
    example: "a button with an empty handler",
    ids: ["inert-control", "native-title", "control-home", "emoji-chrome"],
  },
  {
    name: "Parts and words",
    example: "a raw table where a part exists",
    ids: [
      "import-boundary",
      "primitive-bypass",
      "untrusted-markdown",
      "label-literal",
      "site-copy",
      "waiver-needs-reason",
      "waiver-needs-mark",
      "app-copy",
      "old-anatomy",
    ],
  },
];

const grouped = FAMILIES.flatMap((family) => family.ids);
const unknown = [
  ...facts.lintIds.filter((id) => !grouped.includes(id)),
  ...grouped.filter((id) => !facts.lintIds.includes(id)),
];
if (unknown.length > 0 || grouped.length !== facts.lintIds.length) {
  throw new Error(
    `lint-families: the families and the package's lint rules disagree: ${unknown.join(", ")}`,
  );
}

export const RULE_COUNT = facts.lintIds.length;

/** One row per family for the article's table, the example in the same cell so it fits a 390 px screen. */
export const FAMILY_ROWS = FAMILIES.map((family) => ({
  family: `${family.name}: ${family.example}`,
  rules: family.ids.length,
}));
