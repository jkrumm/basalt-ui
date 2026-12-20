import { expect, test } from "bun:test";

import {
  bareCodePanel,
  edgeDifference,
  fenceCount,
  listDifference,
  readingRoutes,
  sourceOf,
} from "./reading";

test("a fenced block counts once, in a tab as well", () => {
  expect(fenceCount("text\n```sh\nbun add basalt-ui\n```\n")).toBe(1);
  const tab = ['<Tab label="bun">', "", "  ```sh", "  bun add basalt-ui", "  ```", "", "</Tab>"];
  expect(fenceCount(tab.join("\n"))).toBe(1);
  expect(fenceCount("no code\n`inline`")).toBe(0);
});

test("an unclosed fence is still one block, and a longer fence holds a shorter one", () => {
  expect(fenceCount("```sh\nbun add basalt-ui\n")).toBe(1);
  expect(fenceCount("````md\n```sh\nx\n```\n````\n```ts\ny\n```")).toBe(2);
});

test("the item difference names what a header lacks and what it adds", () => {
  const baseline = ["a Docs", "button Search", "a GitHub"];
  expect(listDifference(baseline, baseline)).toEqual({ missing: [], extra: [] });
  expect(listDifference(["a Docs", "a GitHub", "a Demo"], baseline)).toEqual({
    missing: ["button Search"],
    extra: ["a Demo"],
  });
});

test("a tab panel with only a bare code is the pill, a code block is not", () => {
  expect(bareCodePanel(["CODE"])).toBe(true);
  expect(bareCodePanel(["FIGURE"])).toBe(false);
  expect(bareCodePanel(["CODE", "CODE"])).toBe(false);
  expect(bareCodePanel([])).toBe(false);
});

test("two edges are one within a pixel", () => {
  expect(edgeDifference(105, 105.6)).toBeUndefined();
  expect(edgeDifference(105, 296)).toContain("+191 px");
});

test("a reading route list keeps the first part page only", () => {
  const routes = [
    "/docs/",
    "/docs/introduction/",
    "/docs/parts/a/",
    "/docs/parts/b/",
    "/changelog/",
    "/components/",
  ];
  expect(readingRoutes(routes)).toEqual([
    "/docs/",
    "/docs/introduction/",
    "/docs/parts/a/",
    "/changelog/",
  ]);
});

test("a docs page finds its source by file name and by a front-matter slug with the docs prefix", () => {
  expect(sourceOf("/docs/introduction/")).toMatch(/introduction\.mdx$/);
  expect(sourceOf("/docs/agents/")).toMatch(/coding-agents\.mdx$/);
  expect(sourceOf("/docs/")).toBeUndefined();
});
