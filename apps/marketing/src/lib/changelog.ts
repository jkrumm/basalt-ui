import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { SiteRelease } from "basalt-ui/static";

// The build runs from apps/marketing (the Dockerfile and `bun run build`); the bundled page has no source URL to go by.
// The unit suite runs from the repo root, so the app is found from there too.
const APP = existsSync("apps/marketing/package.json")
  ? join(process.cwd(), "apps/marketing")
  : process.cwd();
const CHANGELOG = join(APP, "../../packages/basalt-ui/CHANGELOG.md");

type Group = { label: string; items: string[] };
type Parsed = { release: SiteRelease; lead: string[]; groups: Group[] };
/** A release, plus the change its lead was taken from and no longer lists. */
export type Release = SiteRelease & { lifted?: { label: string; item: string } };

/** A version heading, semantic-release's and changie's: `## [3.0.0](url) (day) — title` or `# 0.1.0 (day)`. */
const HEADING =
  /^#{1,2} \[?(\d+\.\d+\.\d+[\w.-]*)\]?(?:\(([^)]*)\))? \((\d{4}-\d{2}-\d{2})\)(?: — (.+))?/;

/** Which change of a release without a lead paragraph speaks for it; an older name ranks as its newer one. */
const LEAD_ORDER = [
  ["Breaking", "BREAKING CHANGES"],
  ["Added", "Features"],
  ["Changed"],
  ["Fixed", "Bug Fixes"],
  ["Removed"],
  ["Security"],
];

/** A line of the changelog without its trailing commit link, its markdown marks and its scope bold. */
const plain = (line: string): string =>
  line
    // the hidden Issue mark `basalt-ui doctor` reads
    .replace(/\s*<!--.*?-->/g, "")
    .replace(/\s*\(\[[0-9a-f]{7,}\]\([^)]*\)\)\s*$/, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replaceAll("`", "")
    .replaceAll("**", "")
    .trim();

const rank = (group: Group): number => {
  const at = LEAD_ORDER.findIndex((labels) => labels.includes(group.label));
  return at === -1 ? LEAD_ORDER.length : at;
};

/** A release's lead is its own paragraph; without one, its first change, which then leaves its group. */
function withLead({ release, lead, groups }: Parsed): Release {
  const listed = groups.filter((group) => group.items.length > 0);
  let summary = plain(lead.join(" "));
  let lifted: Release["lifted"];
  if (summary === "") {
    const first = listed.toSorted((a, b) => rank(a) - rank(b))[0];
    summary = first?.items.shift() ?? "";
    if (first !== undefined) lifted = { label: first.label, item: summary };
  }
  return {
    ...release,
    ...(summary && { summary }),
    ...(lifted && { lifted }),
    groups: listed.filter((group) => group.items.length > 0),
  };
}

/**
 * The newest `count` releases of a CHANGELOG.md, every one without a count: a heading per version, a
 * `###` group per kind or area, a `*` or `-` line per entry. A `<details>` block, the release's raw
 * commit list, is not read.
 */
export function releases(count = Number.POSITIVE_INFINITY, path = CHANGELOG): Release[] {
  const found: Parsed[] = [];
  let current: Parsed | undefined;
  let group: Group | undefined;
  let collapsed = false;
  let leadEnded = false;
  // An indented line continues the entry above it.
  let entry = false;
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const heading = HEADING.exec(line);
    if (heading !== null) {
      if (found.length === count) break;
      const [, version = "", href, date = "", title] = heading;
      current = {
        release: { version, date, ...(href && { href }), ...(title && { title }), groups: [] },
        lead: [],
        groups: [],
      };
      found.push(current);
      group = undefined;
      collapsed = false;
      leadEnded = false;
      entry = false;
      continue;
    }
    if (line === "<details>") collapsed = true;
    if (line === "</details>") collapsed = false;
    if (collapsed || current === undefined) continue;
    const label = /^### (.+)/.exec(line)?.[1];
    if (label !== undefined) {
      group = { label, items: [] };
      current.groups.push(group);
      entry = false;
      continue;
    }
    // 1.0.0 lists two commits above its first heading.
    if (group === undefined && /^[*-] /.test(line)) {
      group = { label: "Changes", items: [] };
      current.groups.push(group);
    }
    if (group === undefined) {
      // The first paragraph before any group; a list or a comment there is no lead.
      if (/^[^\s*<#-]/.test(line) && !leadEnded) current.lead.push(line);
      else if (current.lead.length > 0) leadEnded = true;
      continue;
    }
    if (/^[*-] /.test(line)) {
      group.items.push(plain(line.slice(2)));
      entry = true;
    } else if (entry && /^\s+\S/.test(line)) {
      group.items[group.items.length - 1] += ` ${plain(line)}`;
    } else entry = false;
  }
  return found.map(withLead);
}

/** Whether an entry opens on the name as a whole word: "Scatter: …" does, "Scatterplot …" does not. */
const opensOn = (item: string, name: string): boolean =>
  item.startsWith(name) && !/^[\w-]/.test(item.slice(name.length));

/** The part the newest release leads with: one that opens an Added entry, else a Changed one. */
export function featuredPart(
  all: readonly Release[],
  names: readonly string[],
): string | undefined {
  const [newest] = all;
  for (const label of ["Added", "Changed"]) {
    const lifted = newest?.lifted?.label === label ? [newest.lifted.item] : [];
    const listed = newest?.groups?.find((group) => group.label === label)?.items ?? [];
    for (const item of [...lifted, ...listed]) {
      const name = names.find((candidate) => opensOn(String(item), candidate));
      if (name !== undefined) return name;
    }
  }
  return undefined;
}
