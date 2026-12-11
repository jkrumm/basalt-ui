// Publishes the agent skills basalt-ui ships at the Agent Skills discovery address, after `astro build`
// empties dist. The format is the Agent Skills Discovery draft, v0.2.0
// (github.com/cloudflare/agent-skills-discovery-rfc): a skill with only SKILL.md ships as that file, one
// with supporting files as a .tar.gz of its directory, and each index entry carries the sha256 of the
// artifact its url names.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  copyFileSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

export const SCHEMA_URI = "https://schemas.agentskills.io/discovery/0.2.0/schema.json";
export const DISCOVERY_PATH = "/.well-known/agent-skills";
export const SKILLS_ROOT = join(
  import.meta.dir,
  "..",
  "..",
  "..",
  "packages",
  "basalt-ui",
  "agent",
  "skills",
);
export const OUT_DIR = join(import.meta.dir, "..", "dist", ".well-known", "agent-skills");

export interface SkillEntry {
  name: string;
  type: "skill-md" | "archive";
  description: string;
  url: string;
  digest: string;
}

export interface SkillIndex {
  $schema: string;
  skills: SkillEntry[];
}

const NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function frontmatter(skillMd: string, key: string): string {
  const block = /^---\n([\s\S]*?)\n---/.exec(skillMd)?.[1] ?? "";
  const line = block.split("\n").find((text) => text.startsWith(`${key}:`));
  if (line === undefined) throw new Error(`SKILL.md has no ${key}: field`);
  return line
    .slice(key.length + 1)
    .trim()
    .replace(/^(["'])(.*)\1$/, "$2");
}

const sha256 = (file: string) =>
  `sha256:${createHash("sha256").update(readFileSync(file)).digest("hex")}`;

function publishSkill(skillsRoot: string, dir: string, out: string): SkillEntry {
  const root = join(skillsRoot, dir);
  const skillMd = readFileSync(join(root, "SKILL.md"), "utf8");
  const name = frontmatter(skillMd, "name");
  const description = frontmatter(skillMd, "description");
  if (name !== dir || name.length > 64 || !NAME.test(name)) {
    throw new Error(
      `${dir}: the SKILL.md name must be the directory name: 1-64 lowercase letters, digits and single hyphens`,
    );
  }
  if (description === "" || description.length > 1024)
    throw new Error(`${name}: description must be 1-1024 characters`);

  const entries = readdirSync(root).sort();
  if (entries.length === 1 && entries[0] === "SKILL.md") {
    mkdirSync(join(out, name), { recursive: true });
    copyFileSync(join(root, "SKILL.md"), join(out, name, "SKILL.md"));
    return {
      name,
      type: "skill-md",
      description,
      url: `${DISCOVERY_PATH}/${name}/SKILL.md`,
      digest: sha256(join(out, name, "SKILL.md")),
    };
  }
  // The entries go in at the archive root (SKILL.md, not name/SKILL.md), as the draft asks.
  const archive = join(out, `${name}.tar.gz`);
  execFileSync("tar", ["-czf", archive, "-C", root, ...entries]);
  return {
    name,
    type: "archive",
    description,
    url: `${DISCOVERY_PATH}/${name}.tar.gz`,
    digest: sha256(archive),
  };
}

/** Writes index.json and every artifact it names under `out`, and returns the index. */
export function publish(skillsRoot = SKILLS_ROOT, out = OUT_DIR): SkillIndex {
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const dirs = readdirSync(skillsRoot)
    .sort()
    .filter((dir) => statSync(join(skillsRoot, dir)).isDirectory());
  const index: SkillIndex = {
    $schema: SCHEMA_URI,
    skills: dirs.map((dir) => publishSkill(skillsRoot, dir, out)),
  };
  writeFileSync(join(out, "index.json"), `${JSON.stringify(index, null, 2)}\n`);
  return index;
}

if (import.meta.main) {
  const { skills } = publish();
  console.log(`agent skills: ${skills.length} published at ${DISCOVERY_PATH}/index.json`);
}
