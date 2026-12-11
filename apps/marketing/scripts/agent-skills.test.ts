import { afterAll, expect, test } from "bun:test";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { DISCOVERY_PATH, publish, SCHEMA_URI, SKILLS_ROOT } from "./agent-skills";

const roots: string[] = [];

function scratch(): string {
  const dir = mkdtempSync(join(tmpdir(), "agent-skills-"));
  roots.push(dir);
  return dir;
}

const digest = (file: string) =>
  `sha256:${createHash("sha256").update(readFileSync(file)).digest("hex")}`;

/** The file a url names, under the directory the index was written to. */
const artifact = (out: string, url: string) => join(out, url.slice(DISCOVERY_PATH.length));

test("every shipped skill is indexed with the digest of the artifact it names", () => {
  const out = scratch();
  const index = publish(SKILLS_ROOT, out);

  expect(index.$schema).toBe(SCHEMA_URI);
  expect(JSON.parse(readFileSync(join(out, "index.json"), "utf8"))).toEqual(index);
  const dirs = readdirSync(SKILLS_ROOT)
    .sort()
    .filter((dir) => statSync(join(SKILLS_ROOT, dir)).isDirectory());
  expect(index.skills.map((skill) => skill.name)).toEqual(dirs);
  for (const skill of index.skills) {
    const file = artifact(out, skill.url);
    expect(skill.digest).toBe(digest(file));
    if (skill.type === "archive") {
      const listing = execFileSync("tar", ["-tzf", file], { encoding: "utf8" }).split("\n");
      expect(listing).toContain("SKILL.md");
    }
  }
});

test("a skill with only SKILL.md ships as that file", () => {
  const root = scratch();
  const out = scratch();
  mkdirSync(join(root, "solo"));
  writeFileSync(
    join(root, "solo", "SKILL.md"),
    "---\nname: solo\ndescription: One file.\n---\n\nBody.\n",
  );

  expect(publish(root, out).skills).toEqual([
    {
      name: "solo",
      type: "skill-md",
      description: "One file.",
      url: "/.well-known/agent-skills/solo/SKILL.md",
      digest: digest(join(out, "solo", "SKILL.md")),
    },
  ]);
});

test("a SKILL.md whose name is not its directory is refused", () => {
  const root = scratch();
  mkdirSync(join(root, "other"));
  writeFileSync(
    join(root, "other", "SKILL.md"),
    "---\nname: wrong\ndescription: Mislabelled.\n---\n",
  );

  expect(() => publish(root, scratch())).toThrow("the SKILL.md name must be the directory name");
});

afterAll(() => {
  for (const dir of roots.splice(0)) rmSync(dir, { recursive: true, force: true });
});
