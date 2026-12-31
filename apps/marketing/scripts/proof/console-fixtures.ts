/**
 * What the Software Factory console reads for its picture: every `/v1` answer of the Pulse and of the Overview, made up
 * here. No project, Issue or number is a real one. Each answer is parsed with the console's own contract, so a picture never shows a shape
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
    state,
    rows: { done, inWork, waiting: total - done - inWork, held: 0, total },
    // the build rows in the order of PLAN_STEP_KINDS: shipped, then at work, then waiting
    steps: Array.from({ length: total }, (_, index) => ({
      key: null,
      issue: null,
      kind:
        index < done
          ? ("shipped" as const)
          : index < done + inWork
            ? ("at_work" as const)
            : ("cannot_yet" as const),
    })),
    atOnce: inWork,
    chunks: chunks.map(([name, shipped, of]) => ({ name, done: shipped, total: of })),
    closed: closed.flatMap((rows, index) =>
      rows === 0 ? [] : [{ day: day(closed.length - 1 - index), rows }],
    ),
    end:
      estimateDays === null
        ? {
            endsAt: null,
            hoursLeft: null,
            by: "unknown" as const,
            why: "no estimate: the plan waits",
          }
        : {
            endsAt: hoursAgo(-24 * estimateDays),
            hoursLeft: estimateDays * 24,
            by: "pace" as const,
            why: null,
          },
    next:
      state === "waiting_for_date"
        ? "Waits for a date: an image host moves."
        : "Next: the open rows, in order.",
    pending: state === "waiting_for_date" ? ("date" as const) : null,
    initiative: null,
    documents: [],
    documentCount: 0,
    marks: marks.map((mark) => ({
      kind: mark.kind,
      row: null,
      title: mark.title,
      short: mark.title,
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
  dated: [],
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

/** Rounded to two places, so the picture's numbers read the same on every run. */
const round = (value: number): number => Math.round(value * 100) / 100;
const sumOf = (values: number[]): number => values.reduce((sum, value) => sum + value, 0);
const minutesAgo = (minutes: number): string =>
  new Date(Date.parse(NOW) - minutes * 60_000).toISOString();
/** Oldest first: one value per step of a slow wave between `low` and `high`. */
const wave = (count: number, low: number, high: number, phase = 0): number[] =>
  Array.from({ length: count }, (_, i) =>
    round(low + ((high - low) * (1 + Math.sin(i / 9 + phase))) / 2),
  );
/** Oldest first: a count of one in every `every` buckets. */
const sparse = (count: number, every: number): number[] =>
  Array.from({ length: count }, (_, i) => (i % every === 0 ? 1 : 0));

/** The week the Overview's head reads: 56 three-hour buckets, the last one still running. */
const SHIPPED_BY = { harbor: sparse(56, 4), lantern: sparse(56, 6), quill: sparse(56, 9) };
const SHIPPED_ALL = Array.from(
  { length: 56 },
  (_, i) => SHIPPED_BY.harbor[i] + SHIPPED_BY.lantern[i] + SHIPPED_BY.quill[i],
);
const WORK_WAVE = wave(56, 3, 7);
const QUEUE_WAVE = wave(56, 9, 14, 1.5);
const WEEK_BUCKETS = Array.from({ length: 56 }, (_, i) => ({
  from: hoursAgo(168 - 3 * i),
  to: hoursAgo(168 - 3 * (i + 1)),
  running: i === 55,
  shipped: SHIPPED_ALL[i],
  atWork: WORK_WAVE[i],
  queued: QUEUE_WAVE[i],
}));

/** One minute of the host's day for each sample: a made-up load that rises and falls. */
const HOST_SAMPLES = Array.from({ length: 240 }, (_, i) => {
  const user = round(40 + 20 * Math.sin(i / 23));
  const sys = round(8 + 3 * Math.cos(i / 11));
  return {
    at: minutesAgo(239 - i),
    load: round(5 + 3 * Math.sin(i / 17)),
    memoryUsedPct: round(58 + 6 * Math.sin(i / 31)),
    swapUsedPct: round(10 + 4 * Math.sin(i / 41)),
    swapoutMbPer300s: 0,
    processes: 412 + (i % 9),
    cpuUserPct: user,
    cpuSysPct: sys,
    cpuIdlePct: round(100 - user - sys),
  };
});

const lane = (position: number) => ({
  open: true,
  position,
  reason: null,
  closed: null,
  why: null,
  opens_at: null,
});
/** One Claude account as the accounts view reads it: open on every lane, with its place for new leads. */
const fixtureAccount = (id: string, used: number, leads: string[]) => ({
  id,
  plan: "max",
  units: { session: 100, weekly: 1000 },
  enabled: true,
  auth_ok: true,
  exhausted_until: null,
  limits: [],
  mode: {
    kind: "normal",
    for: null,
    until: null,
    until_at: null,
    why: null,
    source: "registry",
    set_at: null,
    set_on: null,
    expired: false,
  },
  reserve: null,
  closed: null,
  lanes: { building: lane(1), research: lane(2), you: lane(3) },
  forecast: null,
  resets: [],
  leads,
  account: id,
  fiveHourUsed: used,
  weeklyUsed: round(used * 0.6),
  fiveHourResetsAt: minutesAgo(-180),
  weeklyResetsAt: hoursAgo(-96),
  exhaustedUntil: null,
  fresh: true,
  rank: 1,
  rankReason: null,
});

/** Path to the contract's schema for it and the answer given. */
export const ANSWERS: Readonly<Record<string, readonly [schema: string, body: unknown]>> = {
  "/v1/products": ["ProductsModel", { at: NOW, from: NOW, products: [] }],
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
        proving: { count: 1, issues: issues(440, 1), reasons: {} },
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
  "/v1/queue": [
    "QueueListModel",
    {
      at: NOW,
      look: { state: "ok", readAt: NOW },
      counts: { queued: 0, canStart: 0, cannotYet: 0 },
      waits: [],
      products: [],
      groups: [],
      matched: 0,
      entries: [],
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
  "/v1/issues": ["ReadIssueCards", { issues: [], total: 0, omitted: 0 }],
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
  "/v1/yours": [
    "YoursModel",
    {
      asOf: NOW,
      blindSince: null,
      head: {
        count: 2,
        minutes: 6,
        unknown: 0,
        next: null,
        sentence: "Two things, about 6 minutes",
      },
      matters: [
        {
          id: "decision_421",
          ids: ["decision_421"],
          kind: "decision",
          act: "Pick the month view: a grid or a list",
          product: "Harbor",
          minutes: 4,
          group: "here",
          place: "In the console",
          whyYou: "Only you can pick the product direction.",
          ifYouLeave: null,
          asked: hoursAgo(5),
          need: null,
          command: null,
          said: [],
          steps: [],
          stepsWritten: false,
          doneMeans: null,
          checks: "none",
          endsAt: null,
          atEnd: null,
          holds: { issues: ["issue_421"], rows: 4 },
          about: ["issue_421"],
        },
        {
          id: "errand_422",
          ids: ["errand_422"],
          kind: "errand",
          act: "Accept the new store terms",
          product: "Lantern",
          minutes: 2,
          group: "macbook",
          place: "At the MacBook",
          whyYou: "Only you can accept the terms.",
          ifYouLeave: null,
          asked: hoursAgo(26),
          need: "approval",
          command: null,
          said: [],
          steps: [],
          stepsWritten: false,
          doneMeans: null,
          checks: "none",
          endsAt: null,
          atEnd: null,
          holds: { issues: [], rows: 2 },
          about: ["issue_422"],
        },
      ],
      later: [],
    },
  ],
  "/v1/ended": [
    "EndedModel",
    {
      at: NOW,
      rows: [
        {
          issue: "issue_418",
          number: 418,
          title: "Mail saves drafts",
          short: "Mail saves",
          product: "Harbor",
          from: "Checkout in one step",
          workedMs: 5_400_000,
          endedAt: hoursAgo(3),
          outcome: "shipped",
          reason: null,
        },
        {
          issue: "issue_416",
          number: 416,
          title: "Search filters by date",
          short: "Search filters",
          product: "Lantern",
          from: null,
          workedMs: 2_700_000,
          endedAt: hoursAgo(9),
          outcome: "dropped",
          reason: "Folded into issue_420.",
        },
      ],
    },
  ],
  "/v1/library": [
    "LibraryModel",
    {
      at: NOW,
      again: [],
      current: [],
      asks: [],
      comments: [],
      products: [],
      agents: { count: 0 },
      past: { count: 0 },
    },
  ],
  "/v1/now": [
    "NowModel",
    {
      at: NOW,
      window: "7d",
      bucket: "3h",
      parts: {
        work: { state: "ok", readAt: NOW },
        queue: { state: "ok", readAt: NOW },
        clock: { state: "ok", readAt: NOW },
        lasts: { state: "ok", readAt: NOW },
      },
      limit: {
        kind: "load",
        words: "the mini's load",
        project: null,
        since: hoursAgo(1),
        proof: [{ words: "load average", value: 9.4, unit: null }],
        second: null,
        readAt: NOW,
      },
      head: {
        kind: "limit",
        title: "The mini is at its load line",
        line: "New steps wait for a slot until the load falls.",
        under: null,
      },
      dates: [
        {
          at: hoursAgo(-264),
          kind: "dated",
          words: "Image host moves",
          needsHim: false,
          target: "/roadmap",
        },
      ],
      faults: { count: 0, names: [] },
      counts: {
        atWork: 6,
        proving: 1,
        queued: 12,
        canStart: 5,
        cannotYet: 7,
        shipped: sumOf(SHIPPED_ALL),
        shipped24h: sumOf(SHIPPED_ALL.slice(-8)),
        lastsHours: 96,
      },
      cannotYetReasons: [
        { kind: "chain", words: "waits for another change", count: 5 },
        { kind: "date", words: "waits for a date", count: 2 },
      ],
      waits: [],
      buckets: WEEK_BUCKETS,
      products: [
        {
          product: "Harbor",
          project: "harbor-booking",
          atWork: 3,
          proving: 1,
          queued: 5,
          canStart: 2,
          cannotYet: 3,
          shipped: sumOf(SHIPPED_BY.harbor),
          shipped24h: sumOf(SHIPPED_BY.harbor.slice(-8)),
          shippedPerBucket: SHIPPED_BY.harbor,
          lastsHours: 72,
          own: null,
        },
        {
          product: "Lantern",
          project: "lantern-notes",
          atWork: 2,
          proving: 0,
          queued: 6,
          canStart: 3,
          cannotYet: 3,
          shipped: sumOf(SHIPPED_BY.lantern),
          shipped24h: sumOf(SHIPPED_BY.lantern.slice(-8)),
          shippedPerBucket: SHIPPED_BY.lantern,
          lastsHours: 120,
          own: { kind: "chain", words: "waits for another change", count: 3 },
        },
        {
          product: "Quill",
          project: "quill-press",
          atWork: 1,
          proving: 0,
          queued: 1,
          canStart: 0,
          cannotYet: 1,
          shipped: sumOf(SHIPPED_BY.quill),
          shipped24h: sumOf(SHIPPED_BY.quill.slice(-8)),
          shippedPerBucket: SHIPPED_BY.quill,
          lastsHours: 48,
          own: null,
        },
      ],
      other: null,
    },
  ],
  "/v1/at-work": [
    "AtWork",
    {
      at: NOW,
      agents: [
        {
          issue: "issue_412",
          title: "Retry a declined payment once",
          short: "Payment retry",
          product: "Harbor",
          plan: "harbor-booking/checkout",
          startedAt: hoursAgo(1),
          station: "building",
          since: hoursAgo(1),
          hereMinutes: 60,
          usualMinutes: 40,
          stuck: false,
          say: { words: "Building the retry step on the checkout branch.", at: hoursAgo(1) },
          on: "the build of the branch",
          agent: "/agents/issue_412",
          seat: null,
        },
        {
          issue: "issue_413",
          title: "Back off the sync retries",
          short: "Sync backoff",
          product: "Lantern",
          plan: "lantern-notes/offline",
          startedAt: hoursAgo(0.5),
          station: "checking",
          since: minutesAgo(12),
          hereMinutes: 12,
          usualMinutes: 25,
          stuck: false,
          say: { words: "Running the sync tests in the test slot.", at: minutesAgo(12) },
          on: "the test slot",
          agent: "/agents/issue_413",
          seat: null,
        },
      ],
      proving: [],
      aside: [],
    },
  ],
  "/v1/faults": ["FaultsModel", { at: NOW, faults: [] }],
  "/v1/limits": ["LimitsView", { hours: 24, readAt: NOW, limits: [] }],
  "/v1/changes": ["ChangesView", { days: 7, readAt: NOW, changes: [] }],
  "/v1/threads": ["ThreadsView", { threads: [], talks: 0, used: [], newProducts: [], on: [] }],
  "/v1/look-at": [
    "LookAtModel",
    {
      at: NOW,
      entries: [
        {
          id: "artifact_415",
          kind: "document",
          product: "Harbor",
          plan: null,
          title: "Why the checkout dropped a payment",
          short: "Payment drop",
          line: "A report on the payment step, four minutes to read.",
          picture: null,
          at: hoursAgo(2),
          address: "/artifacts/artifact_415",
          look: null,
          minutes: 4,
        },
        {
          id: "issue_418",
          kind: "result",
          product: "Lantern",
          plan: "lantern-notes/offline",
          title: "Sync conflicts show a clear choice",
          short: "Conflict choice",
          line: "Shipped and watched: no conflict has come back since.",
          picture: null,
          at: hoursAgo(6),
          address: "/issues/issue_418",
          look: null,
          minutes: null,
        },
      ],
      more: 0,
      minutes: 4,
    },
  ],
  "/v1/accounts": [
    "AccountsView",
    {
      schema: 1,
      at: NOW,
      machine: "mini",
      rule: "1",
      default_account: "max-1",
      lanes: ["building", "research", "you"],
      accounts: [
        fixtureAccount("max-1", 42, ["issue_412"]),
        fixtureAccount("max-2", 17, ["issue_413"]),
      ],
      health: null,
      pool: null,
      pool_reason: "no forecast yet",
    },
  ],
  "/v1/machines": [
    "MachinesModel",
    {
      at: NOW,
      machines: [
        {
          name: "mini",
          role: "factory",
          state: "constrained",
          reason: "the load is over its line",
          usage: { cpuBusyPct: 88, memoryUsedPct: 61, memoryPressure: "normal" },
          load: 9.4,
          loadCeiling: 8,
          swapUsedPct: 12,
          steps: { running: ["test:unit", "build"], waiting: ["test:layout"], slots: 4 },
          lastContactAt: NOW,
          presence: null,
          leads: null,
          leadSeats: null,
        },
        {
          name: "workbench",
          role: "step-host",
          state: "available",
          reason: null,
          usage: { cpuBusyPct: 34, memoryUsedPct: 40, memoryPressure: null },
          load: 2.1,
          loadCeiling: 6,
          swapUsedPct: 0,
          steps: { running: [], waiting: [], slots: 2 },
          lastContactAt: NOW,
          presence: null,
          leads: null,
          leadSeats: null,
        },
      ],
    },
  ],
  "/v1/places": [
    "PlacesModel",
    {
      at: NOW,
      window: "24h",
      head: {
        title: "The mini is at its load line",
        line: "Waiting steps stay in line until the load falls: no other place runs their checks.",
        waits: "Waiting steps stay in line until the load falls.",
      },
      places: [
        {
          key: "mini",
          kind: "machine",
          name: "Mac mini",
          state: "full",
          reason: "the load is over its line",
          silent: false,
          since: null,
          used: 9.4,
          limit: 8,
          unit: "load",
          memoryUsedPct: 61,
          memoryPressure: "normal",
          running: [
            { step: "test:unit", product: "Harbor", since: minutesAgo(20), issue: 441 },
            { step: "build", product: "Lantern", since: minutesAgo(8), issue: 442 },
          ],
          waiting: [{ step: "test:layout", product: "Quill", since: minutesAgo(5), issue: 443 }],
          workRunning: 6,
          workWaiting: 2,
          waitingWhy: "the load is over its line until it falls",
          hours: Array.from({ length: 24 }, (_, i) => ({
            at: hoursAgo(23 - i),
            share: round(0.75 + 0.35 * Math.sin(i / 3)),
          })),
          minutesAtLimit: 42,
          peak: null,
        },
        {
          key: "workbench",
          kind: "machine",
          name: "Workbench",
          state: "room",
          reason: null,
          silent: false,
          since: null,
          used: 2.1,
          limit: 6,
          unit: "load",
          memoryUsedPct: 40,
          memoryPressure: null,
          running: [],
          waiting: [],
          workRunning: 0,
          workWaiting: 0,
          waitingWhy: null,
          hours: Array.from({ length: 24 }, (_, i) => ({
            at: hoursAgo(23 - i),
            share: round(0.3 + 0.1 * Math.sin(i / 4)),
          })),
          minutesAtLimit: 0,
          peak: null,
        },
        {
          key: "github-jobs",
          kind: "github",
          name: "GitHub jobs",
          state: "room",
          reason: null,
          silent: false,
          since: null,
          used: null,
          limit: null,
          unit: "jobs",
          memoryUsedPct: null,
          memoryPressure: null,
          running: [],
          waiting: [],
          workRunning: 0,
          workWaiting: 0,
          waitingWhy: null,
          hours: [],
          minutesAtLimit: null,
          peak: null,
        },
      ],
    },
  ],
  "/v1/settled": [
    "SettledModel",
    {
      asOf: NOW,
      days: 7,
      entries: [
        {
          id: "decision_419",
          kind: "decision",
          product: "Harbor",
          plan: "harbor-booking/checkout",
          issue: "issue_419",
          at: hoursAgo(30),
          words: "The retry default stood: one retry, no prompt.",
          taken: null,
          technical: false,
          proof: null,
          by: "the factory",
          since: null,
          back: null,
        },
        {
          id: "gate_417",
          kind: "gate",
          product: "Quill",
          plan: null,
          issue: "issue_417",
          at: hoursAgo(50),
          words: "The import gate passed on its own.",
          taken: null,
          technical: false,
          proof: null,
          by: "the factory",
          since: null,
          back: null,
        },
      ],
      tally: [
        { at: hoursAgo(30), by: "answer" },
        { at: hoursAgo(50), by: "factory" },
      ],
      omitted: 0,
    },
  ],
  "/v1/threads/tiers": [
    "ThreadTiersView",
    {
      tiers: [
        {
          tier: "haiku",
          name: "Haiku",
          line: "Quick answers and small edits.",
          default: false,
          unavailable: null,
        },
        {
          tier: "sonnet",
          name: "Sonnet",
          line: "The usual choice for a chat.",
          default: true,
          unavailable: null,
        },
        {
          tier: "opus",
          name: "Opus",
          line: "Hard design and tricky bugs.",
          default: false,
          unavailable: null,
        },
      ],
      efforts: ["low", "medium", "high"],
      default: { tier: "sonnet", effort: "medium", name: "Sonnet, medium", default: true },
    },
  ],
  "/v1/limit": [
    "LimitNowReply",
    {
      at: NOW,
      limit: {
        kind: "load",
        words: "the mini's load",
        project: null,
        since: hoursAgo(1),
        proof: [{ words: "load average", value: 9.4, unit: null }],
        second: null,
        readAt: NOW,
      },
      cure: "none",
      others: [],
    },
  ],
  "/v1/host": [
    "HostHistoryModel",
    {
      at: NOW,
      version: "1.0.0",
      startedAt: hoursAgo(9),
      samples: HOST_SAMPLES,
      topByCpu: [
        { pid: 4101, command: "bun", cpuPct: 46.2, memoryMb: 612 },
        { pid: 2207, command: "node", cpuPct: 18.9, memoryMb: 340 },
        { pid: 880, command: "postgres", cpuPct: 4.1, memoryMb: 128 },
      ],
      topByMemory: [
        { pid: 2207, command: "node", cpuPct: 18.9, memoryMb: 340 },
        { pid: 4101, command: "bun", cpuPct: 46.2, memoryMb: 612 },
        { pid: 880, command: "postgres", cpuPct: 4.1, memoryMb: 128 },
      ],
      github: Array.from({ length: 24 }, (_, i) => ({
        resetAt: hoursAgo(23 - i),
        used: 900 + i * 40,
        limit: 5000,
        calls: [{ caller: "factory", counted: 120 + i, free: 30, refused: 0 }],
      })),
    },
  ],
};

/** A schema of the console's contract: parses a body, or throws on one it refuses. */
export type Contract = Record<string, { parse: (data: unknown) => unknown } | undefined>;

/** A fixture the contract does not parse: its path, the schema it names, and why. */
export type Drift = { path: string; name: string; cause: unknown };

/** The console's contract file in the checkout under `root`: another repo's, so only `loadContract` and the check read it. */
export const contractFile = (root: string): string =>
  join(root, "software-factory/packages/contract/src/index.ts");

export async function loadContract(root: string): Promise<Contract> {
  // a computed path: the site's typecheck must not follow into another repo's source
  return (await import(contractFile(root))) as Contract;
}

/** Every answer the contract does not parse, or whose schema it lacks, in the order of `answers`. */
export function drift(contract: Contract, answers: typeof ANSWERS = ANSWERS): Drift[] {
  return Object.entries(answers).flatMap(([path, [name, body]]) => {
    const schema = contract[name];
    if (schema === undefined)
      return [{ path, name, cause: new Error(`the contract has no ${name}`) }];
    try {
      schema.parse(body);
      return [];
    } catch (cause) {
      return [{ path, name, cause }];
    }
  });
}

/** The answers, each parsed with the console's contract: one it refuses throws, named by its path and schema. */
export function consoleFixtures(
  contract: Contract,
  answers: typeof ANSWERS = ANSWERS,
): Map<string, unknown> {
  const [first] = drift(contract, answers);
  if (first !== undefined) {
    throw new Error(`proof: the fixture for ${first.path} is no ${first.name}`, {
      cause: first.cause,
    });
  }
  return new Map(Object.entries(answers).map(([path, [, body]]) => [path, body]));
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
