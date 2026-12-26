/**
 * What the Software Factory console reads for its picture: every `/v1` answer of the Pulse, made up here. No project,
 * Issue or number is a real one. Each answer is parsed with the console's own contract, so a picture never shows a shape
 * the app would refuse.
 */
import { join } from "node:path";
import type { Page } from "playwright-core";

/** The browser's clock in the picture: ages and axes read the same on every run. */
const NOW = "2026-12-01T09:00:00.000Z";

const hoursAgo = (hours: number): string =>
  new Date(Date.parse(NOW) - hours * 3_600_000).toISOString();
const day = (back: number): string => hoursAgo(back * 24).slice(0, 10);

type Chunk = [name: string, done: number, total: number];
type Mark = { kind: "date" | "owner" | "release"; title: string; days: number };

/** The project each product builds, as the runway names them. */
const PROJECTS = { Harbor: "harbor-booking", Lantern: "lantern-notes", Quill: "quill-press" };

// a plan's `now` card in the contract's states, the sentence the screen shows for each fixture state
const planNow = (state: "building" | "next" | "waits_on_you" | "waiting_for_date") => {
  if (state === "waits_on_you") {
    return {
      state: "waiting" as const,
      holder: "you" as const,
      since: null,
      until: null,
      sentence: "Waiting on you: one decision is open.",
    };
  }
  if (state === "waiting_for_date") {
    return {
      state: "waiting" as const,
      holder: "date" as const,
      since: null,
      until: null,
      sentence: "Waiting for a date: an image host moves.",
    };
  }
  return {
    state: "building" as const,
    holder: null,
    since: null,
    until: null,
    sentence: "Building: a row is in work or can start.",
  };
};

/** A plan of the roadmap; `closed` is the rows shipped on each of the last nine days, today last. */
const plan = (
  product: keyof typeof PROJECTS,
  slug: string,
  title: string,
  state: "building" | "next" | "waits_on_you" | "waiting_for_date",
  chunks: Chunk[],
  closed: number[],
  estimateDays: number | null,
  marks: Mark[] = [],
) => {
  const done = chunks.reduce((sum, chunk) => sum + chunk[1], 0);
  const total = chunks.reduce((sum, chunk) => sum + chunk[2], 0);
  const inWork = state === "building" ? 2 : 0;
  const project = PROJECTS[product];
  return {
    plan: `${project}/${slug}`,
    product,
    title,
    name: title,
    about: [project],
    unknownAbout: [],
    outcome: null,
    now: planNow(state),
    // no plan here has a read row, so every row is a build row
    phase: "building" as const,
    built: done,
    buildTotal: total,
    proofDate: null,
    measures: [],
    shelved: false,
    state,
    rows: { done, inWork, waiting: total - done - inWork, held: 0, total },
    chunks: chunks.map(([name, shipped, of]) => ({ name, done: shipped, total: of })),
    closed: closed.flatMap((rows, index) =>
      rows === 0 ? [] : [{ day: day(closed.length - 1 - index), rows }],
    ),
    estimateDays,
    pending: state === "waiting_for_date" ? ("date" as const) : null,
    initiative: null,
    documents: [],
    documentCount: 0,
    marks: marks.map((mark) => ({
      kind: mark.kind,
      row: null,
      title: mark.title,
      at: hoursAgo(-24 * mark.days),
      days: null,
      ref: null,
      default: null,
    })),
  };
};

const PLANS = [
  plan(
    "Harbor",
    "checkout",
    "Checkout in one step",
    "building",
    [
      ["Cart", 6, 6],
      ["Payment", 5, 8],
      ["Receipts", 1, 5],
    ],
    [1, 0, 2, 1, 0, 3, 2, 1, 2],
    4,
    [{ kind: "release", title: "Harbor 2.4", days: 7 }],
  ),
  plan(
    "Harbor",
    "calendar",
    "Shared berth calendar",
    "waits_on_you",
    [
      ["Week view", 4, 4],
      ["Invites", 2, 7],
    ],
    [0, 1, 1, 0, 0, 2, 0, 0, 0],
    6,
    [{ kind: "owner", title: "Pick the month view", days: 2 }],
  ),
  plan(
    "Lantern",
    "offline",
    "Notes that work offline",
    "building",
    [
      ["Local store", 7, 7],
      ["Sync", 6, 11],
      ["Conflicts", 0, 4],
    ],
    [2, 1, 0, 2, 3, 1, 0, 2, 1],
    5,
  ),
  plan(
    "Lantern",
    "search",
    "Search across notebooks",
    "next",
    [
      ["Index", 3, 3],
      ["Filters", 1, 6],
    ],
    [0, 0, 1, 1, 1, 0, 1, 0, 0],
    3,
    [{ kind: "date", title: "Read the search figures", days: 9 }],
  ),
  plan(
    "Quill",
    "themes",
    "Themes for every page",
    "building",
    [
      ["Tokens", 5, 5],
      ["Templates", 8, 10],
    ],
    [1, 2, 1, 0, 2, 2, 1, 3, 1],
    2,
  ),
  plan(
    "Quill",
    "import",
    "Import a folder of drafts",
    "waiting_for_date",
    [
      ["Parser", 4, 4],
      ["Images", 0, 3],
    ],
    [0, 0, 0, 1, 2, 1, 0, 0, 0],
    null,
    [{ kind: "date", title: "Image host moves", days: 11 }],
  ),
];

const shipped = (counts: number[]) =>
  counts.map((count, index) => ({ day: day(counts.length - 1 - index), count }));

/** How long one project's queue lasts; `perDay` is its pace in lead minutes. */
const runway = (
  running: number,
  ready: number,
  blocked: number,
  minutes: number,
  days: [low: number, high: number],
  counts: number[],
) => ({
  minutes,
  running,
  ready,
  blocked,
  days: { low: days[0], high: days[1] },
  hours: Math.round(days[1] * 24),
  paces: [
    {
      windowDays: 7,
      minutesPerDay: Math.round(minutes / days[0]),
      days: days[0],
      dryAt: hoursAgo(-24 * days[0]),
      weekday: null,
    },
  ],
  shipped: shipped(counts),
  why: null,
});

const issues = (from: number, count: number): string[] =>
  Array.from({ length: count }, (_, index) => `issue_${from + index}`);

const DO_THIS = {
  steps: ["Read the two variants and pick one"],
  machine: "console" as const,
  where: "In the console",
  command: null,
  ends: null,
};

/** One thing that waits on the owner. */
const need = (
  kind: "decision" | "review" | "errand",
  issue: number,
  repo: string,
  title: string,
  summary: string,
  hours: number,
  rows: number,
) => ({
  kind,
  id: `${kind}_${issue}`,
  issue: `issue_${issue}`,
  repo,
  plan: null,
  product: null,
  title,
  summary,
  since: hoursAgo(hours),
  ageMs: hours * 3_600_000,
  stale: false,
  defaultAt: kind === "decision" ? hoursAgo(-48) : null,
  judge: null,
  link: { type: kind === "review" ? "artifact" : kind, id: `${kind}_${issue}` },
  artifact: null,
  origin: null,
  source: null,
  command: null,
  host: null,
  unrouted: null,
  sourceLink: null,
  tried: null,
  screenWait: null,
  need: kind === "errand" ? ("hands" as const) : null,
  joined: 0,
  joinedIssues: [],
  wait: null,
  holds: { issues: [], rows, wentAhead: { issues: [], rows: 0 } },
  seat: null,
  doThis: DO_THIS,
  redacted: false,
});

/** The same thing as one line of the Pulse's "Waits on you". */
const next = (
  kind: "decision" | "errand",
  issue: number,
  words: string,
  hours: number,
  rows: number,
) => ({
  kind,
  ref: `${kind}_${issue}`,
  words,
  holds: { rows, issues: 1 },
  since: hoursAgo(hours),
  tried: null,
});

const report = (issue: number, repo: string, title: string, hours: number) => ({
  id: `artifact_${issue}`,
  issueId: `issue_${issue}`,
  repo,
  issueRepo: repo,
  kind: "report" as const,
  title,
  format: "markdown" as const,
  author: "lead" as const,
  createdAt: hoursAgo(hours),
  forOwner: true,
  revisions: [
    { n: 1, sha256: "0".repeat(64), bytes: 4200, note: null, createdAt: hoursAgo(hours) },
  ],
});

const WORK = { notStarted: 31, inWork: 9, reasons: {}, running: 6, checking: 3 };
const queue = <T>(value: T) => ({
  settling: value,
  queued: value,
  working: value,
  waiting: value,
  watching: value,
});

/** The runway the console reads (`/v1/runway`), and the figure the Pulse headline is built from. */
const RUNWAY = {
  at: NOW,
  queueRead: true,
  shipped24h: 17,
  behindYou: { issues: 0, items: 0 },
  all: runway(6, 14, 12, 1900, [3, 4], [9, 14, 12, 8, 11, 18, 15, 21, 6]),
  projects: [
    { project: "harbor-booking", ...runway(3, 6, 5, 780, [2, 3], [4, 6, 5, 3, 5, 8, 6, 9, 3]) },
    { project: "lantern-notes", ...runway(2, 7, 6, 860, [4, 5], [3, 5, 4, 3, 4, 6, 5, 7, 2]) },
    { project: "quill-press", ...runway(1, 1, 1, 190, [1.5, 2], [2, 3, 3, 2, 2, 4, 4, 5, 1]) },
  ],
  later: [],
};

/** 168 hourly buckets for the 7-day flow trend, oldest first: a made-up week with a rise each day and a queue that drains and refills. */
const TREND_BUCKETS = Array.from({ length: 168 }, (_, i) => {
  const point = (peak: number) => ({ peak, avg: peak });
  const day = Math.sin(((i - 8) / 24) * 2 * Math.PI);
  const load = Math.round(4.5 + 2 * day + Math.sin(i / 37));
  return {
    at: hoursAgo(168 - i),
    running: point(load),
    notStarted: point(Math.round(6 - 2.5 * Math.sin(i / 29) - day)),
    checking: point(1),
    inWork: point(load + 1),
    waiting: point(1),
    withLead: point(load),
    startable: point(3),
    shipped: day > 0 ? (i % 4 === 0 ? 2 : 0) : i % 11 === 0 ? 1 : 0,
  };
});

/** Path to the contract's schema for it and the answer given. */
export const ANSWERS: Readonly<Record<string, readonly [schema: string, body: unknown]>> = {
  "/v1/pulse": [
    "PulseModel",
    {
      at: NOW,
      headline: {
        line: "6 leads are building. 2 things wait on you.",
        parts: [
          { text: "6 leads are building.", target: "board" },
          { text: "2 things wait on you.", target: "needs" },
        ],
      },
      horizon: {
        all: {
          days: 3.5,
          supply: 40,
          ready: 14,
          workBlocked: 12,
          shipped7d: 96,
          criticalPathDays: 2,
          why: null,
        },
        products: [],
      },
      runway: RUNWAY,
      stale: false,
      readingAt: NOW,
      flow: {
        shippedLastHour: 3,
        medianHour: 1,
        shippedLast24h: 17,
        hoursSinceShip: 0,
        pace: "above",
        line: "3 shipped in the last hour, above the usual 1.",
        trend: null,
      },
      exceptions: [],
      paused: [],
      states: {
        running: { count: 6, issues: issues(410, 6), reasons: {} },
        waiting: { count: 3, issues: issues(420, 3), reasons: {} },
        ready: { count: 14, issues: issues(430, 14), reasons: {} },
        held: { count: 0, issues: [], reasons: {} },
      },
      oldest: [],
      holds: [],
      limit: null,
      reasonCounts: [],
      notLimits: [],
    },
  ],
  "/v1/plan-roadmap": [
    "PlanRoadmapModel",
    {
      at: NOW,
      doneRecently: 0,
      recent: [],
      planned: [],
      entries: PLANS,
      later: [],
      initiatives: [],
      folded: { count: 0, items: [], next: null, plans: [] },
    },
  ],
  "/v1/flow/trend": [
    "FlowTrendSeries",
    { at: NOW, window: "7d", bucket: "hour", buckets: TREND_BUCKETS },
  ],
  "/v1/runway": ["RunwayModel", RUNWAY],
  "/v1/needs": [
    "NeedsModel",
    {
      at: NOW,
      load: {
        days: 7,
        ownerActs: { per100: 4, acts: 4, shipped: 96, neededHim: 3 },
        errandsReached: { perDay: 0.3, errands: 2 },
      },
      items: [
        need(
          "decision",
          421,
          "harbor-booking",
          "Month view: a grid or a list of berths?",
          "The grid shows the whole month, the list reads on a phone.",
          5,
          4,
        ),
        need(
          "errand",
          422,
          "lantern-notes",
          "Accept the new store terms",
          "The sync release waits for the signed terms.",
          26,
          2,
        ),
      ],
      counts: {
        decision: 1,
        review: 0,
        comment: 0,
        gate: 0,
        errand: 1,
        held_signal: 0,
        long_wait: 0,
        yours: 2,
        intake: 0,
      },
      setByYou: [],
      next: [
        next("decision", 421, "Month view: a grid or a list of berths?", 5, 4),
        next("errand", 422, "Accept the new store terms", 26, 2),
      ],
    },
  ],
  "/v1/since": [
    "SinceModel",
    {
      at: NOW,
      since: hoursAgo(14),
      categories: {
        shipped: { count: 11, items: [] },
        failed: { count: 0, items: [] },
        dropped: { count: 0, items: [] },
        screen: { count: 0, items: [] },
        errands: { count: 0, items: [] },
        filed: { count: 0, byOrigin: [], items: [] },
        incidents: { count: 0, items: [] },
      },
    },
  ],
  "/v1/artifacts": [
    "ArtifactList",
    {
      artifacts: [
        report(415, "harbor-booking", "Why the checkout dropped a payment", 2),
        report(416, "lantern-notes", "Sync conflicts: what users see", 7),
        report(417, "quill-press", "Theme contrast on every template", 20),
      ],
    },
  ],
  "/v1/artifact-collections": ["CollectionList", { collections: [] }],
  "/v1/issues": ["ReadIssueCards", { issues: [] }],
  "/v1/chain": ["ChainModel", { at: NOW, nodes: [], edges: [], blocking: {} }],
  "/v1/flow": [
    "FlowModel",
    {
      at: NOW,
      states: queue({ count: 0, issues: [] }),
      closedRecently: [],
      perProject: [],
      work: WORK,
      queueStates: { global: "run", projects: {} },
      trend: {
        at: Array.from({ length: 8 }, (_, index) => hoursAgo((7 - index) * 24)),
        states: queue(Array.from({ length: 8 }, () => 0)),
        shipped: Array.from({ length: 7 }, () => 0),
        shippedBefore: 0,
        shippedHourly: Array.from({ length: 168 }, () => 0),
        shippedDaily30: Array.from({ length: 30 }, () => 0),
      },
    },
  ],
};

/** The answers, each parsed with the contract of the console checkout under `root`. */
export async function consoleFixtures(
  root: string,
  answers: typeof ANSWERS = ANSWERS,
): Promise<Map<string, unknown>> {
  // a computed path: the site's typecheck must not follow into another repo's source
  const contract = (await import(
    join(root, "software-factory/packages/contract/src/index.ts")
  )) as Record<string, { parse: (data: unknown) => unknown } | undefined>;
  return new Map(
    Object.entries(answers).map(([path, [name, body]]) => {
      const schema = contract[name];
      if (schema === undefined) throw new Error(`proof: the contract has no ${name}`);
      try {
        schema.parse(body);
      } catch (error) {
        throw new Error(`proof: the fixture for ${path} is no ${name}`, { cause: error });
      }
      return [path, body];
    }),
  );
}

/** Answers every `/v1` call of the page; a path without a fixture gets a 404 and a line in `errors`. */
export async function mockConsole(
  page: Page,
  fixtures: Map<string, unknown>,
  errors: string[],
): Promise<void> {
  await page.clock.setFixedTime(NOW);
  // the change stream says hello and stays open: a route can only answer and close, which reads as a dropped server
  await page.addInitScript(() => {
    const real = window.fetch.bind(window);
    window.fetch = Object.assign((input: RequestInfo | URL, init?: RequestInit) => {
      if (!String(input instanceof Request ? input.url : input).includes("/v1/stream")) {
        return real(input, init);
      }
      const body = new ReadableStream<Uint8Array>({
        start: (controller) =>
          controller.enqueue(new TextEncoder().encode("event: hello\ndata: {}\n\n")),
      });
      const headers = { "content-type": "text/event-stream" };
      return Promise.resolve(new Response(body, { headers }));
    }, window.fetch);
  });
  await page.route("**/v1/**", (route) => {
    const { pathname } = new URL(route.request().url());
    const body = fixtures.get(pathname);
    if (body !== undefined) return route.fulfill({ json: body });
    errors.push(`asked for an unlisted path: ${pathname}`);
    return route.fulfill({ status: 404, json: { error: "no fixture" } });
  });
}
