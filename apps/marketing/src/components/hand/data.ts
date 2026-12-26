/**
 * The made-up company of /: a B2B software firm's accounts and revenue. Every figure is derived
 * from a fixed seed, so a build always draws the same page. No row is a real customer.
 */

export type Stage = "trial" | "active" | "risk" | "churned";
export type Plan = "Team" | "Business" | "Enterprise";

export type Account = {
  id: string;
  name: string;
  domain: string;
  plan: Plan;
  /** The plan as the one tag of the row, for the tags column. */
  plans: readonly Plan[];
  stage: Stage;
  mrr: number;
  mrrBefore: number;
  seats: number;
  seatsBought: number;
  usage: readonly number[];
  owner: string;
  renewal: Date;
  health: number;
  /** Revenue against the month before, in percent: the delta column. */
  change: number;
};

/** A small deterministic generator: the same seed draws the same page on every build. */
function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1_103_515_245 + 12_345) % 2_147_483_648;
    return s / 2_147_483_648;
  };
}

const rand = seeded(42);
const DAY = 86_400_000;
/** The day the made-up company is drawn on: every date derives from it, and the table counts from it too. */
export const TODAY = Date.UTC(2026, 11, 15);

const NAMES: readonly [string, string, Plan, Stage][] = [
  ["Northwind Freight", "northwind.io", "Enterprise", "active"],
  ["Halcyon Labs", "halcyonlabs.com", "Business", "active"],
  ["Kestrel Health", "kestrel.health", "Enterprise", "risk"],
  ["Orbital Pay", "orbitalpay.com", "Business", "active"],
  ["Tallow & Finch", "tallowfinch.co", "Team", "trial"],
  ["Meridian Grid", "meridiangrid.eu", "Enterprise", "active"],
  ["Quarry Analytics", "quarry.dev", "Business", "risk"],
  ["Lumen Legal", "lumenlegal.com", "Team", "active"],
  ["Brightline Logistics", "brightline.com", "Business", "active"],
  ["Ferrous Robotics", "ferrous.ai", "Enterprise", "trial"],
  ["Cobalt Studio", "cobalt.studio", "Team", "churned"],
  ["Juniper Bank", "juniperbank.de", "Enterprise", "active"],
  ["Atlas Clinics", "atlasclinics.org", "Business", "trial"],
  ["Pinecrest Schools", "pinecrest.edu", "Team", "active"],
  ["Vantage Retail", "vantageretail.com", "Business", "risk"],
  ["Solace Insurance", "solace.insure", "Enterprise", "active"],
  ["Nimbus Energy", "nimbus.energy", "Business", "active"],
  ["Harbor Foods", "harborfoods.com", "Team", "churned"],
  ["Ridgeway Motors", "ridgeway.auto", "Business", "trial"],
  ["Elm Street Media", "elmstreet.media", "Team", "active"],
  ["Polar Ventures", "polar.vc", "Team", "risk"],
  ["Sable Security", "sablesec.com", "Enterprise", "active"],
  ["Wavelength Audio", "wavelength.fm", "Team", "trial"],
  ["Cinder Games", "cindergames.com", "Business", "active"],
];

const OWNERS = [
  "Mara Lindqvist",
  "Jonas Weber",
  "Priya Raman",
  "Tomás Ortega",
  "Aiko Tanaka",
] as const;
const PRICE: Record<Plan, number> = { Team: 24, Business: 49, Enterprise: 89 };

/** The share of the month's revenue the listed accounts carry: the rest sits in accounts the table does not show. */
const LISTED_SHARE = 0.5;
const listed = (euros: number): number => Math.round(euros * LISTED_SHARE);

export const ACCOUNTS: readonly Account[] = NAMES.map(([name, domain, plan, stage], i) => {
  const seatsBought =
    plan === "Enterprise"
      ? 120 + Math.round(rand() * 380)
      : plan === "Business"
        ? 30 + Math.round(rand() * 90)
        : 5 + Math.round(rand() * 20);
  const fill =
    stage === "risk" ? 0.35 + rand() * 0.25 : stage === "churned" ? 0 : 0.7 + rand() * 0.3;
  const seats = Math.round(seatsBought * fill);
  const mrr = stage === "churned" ? 0 : stage === "trial" ? 0 : listed(seatsBought * PRICE[plan]);
  const drift =
    stage === "risk" ? -0.12 - rand() * 0.1 : stage === "churned" ? 0 : 0.02 + rand() * 0.12;
  const mrrBefore =
    stage === "churned" ? listed(seatsBought * PRICE[plan]) : Math.round(mrr / (1 + drift));
  const base = Math.max(1, seats);
  const slope =
    stage === "risk" ? -0.06 : stage === "churned" ? -0.2 : stage === "trial" ? 0.12 : 0.02;
  const usage = Array.from({ length: 12 }, (_, w) =>
    Math.max(0, Math.round(base * (1 + slope * (w - 11)) * (0.85 + rand() * 0.3))),
  );
  const health =
    stage === "churned"
      ? 0
      : stage === "risk"
        ? 0.28 + rand() * 0.2
        : stage === "trial"
          ? 0.55 + rand() * 0.2
          : 0.72 + rand() * 0.26;
  return {
    id: `acc-${i + 1}`,
    name,
    domain,
    plan,
    plans: [plan],
    stage,
    mrr,
    mrrBefore,
    seats,
    seatsBought,
    usage,
    owner: OWNERS[i % OWNERS.length] ?? "Mara Lindqvist",
    renewal: new Date(
      TODAY + Math.round(stage === "trial" ? 3 + rand() * 11 : 6 + rand() * 210) * DAY,
    ),
    health: Math.round(health * 100) / 100,
    change: mrrBefore === 0 ? 0 : Math.round(((mrr - mrrBefore) / mrrBefore) * 1000) / 10,
  };
});

export type Month = {
  month: Date;
  team: number;
  business: number;
  enterprise: number;
  total: number;
};

/** Monthly recurring revenue by plan over the last twelve months, in thousands of euros. */
export const MRR: readonly Month[] = Array.from({ length: 12 }, (_, m) => {
  const t = m / 11;
  const team = Math.round((14 + t * 6 + rand() * 1.5) * 10) / 10;
  const business = Math.round((38 + t * 21 + rand() * 2.5) * 10) / 10;
  const enterprise = Math.round((71 + t * 42 + Math.sin(m) * 3) * 10) / 10;
  return {
    month: new Date(Date.UTC(2026, m, 1)),
    team,
    business,
    enterprise,
    total: Math.round((team + business + enterprise) * 10) / 10,
  };
});

export type Latency = { at: Date; p50: number; p95: number };

/** API latency per hour over three days: a daily rhythm and one incident. */
export const LATENCY: readonly Latency[] = Array.from({ length: 72 }, (_, h) => {
  const daily = Math.sin((((h % 24) - 8) / 24) * Math.PI * 2);
  const incident = h >= 49 && h <= 53 ? (3 - Math.abs(h - 51)) * 70 : 0;
  const p50 = Math.round(62 + daily * 14 + rand() * 8 + incident * 0.4);
  return {
    at: new Date(TODAY - (72 - h) * 3_600_000),
    p50,
    p95: Math.round(p50 * 2.1 + rand() * 30 + incident),
  };
});

export type Signup = { week: Date; organic: number; referral: number; paid: number };

/** New sign-ups per week by channel. */
export const SIGNUPS: readonly Signup[] = Array.from({ length: 12 }, (_, w) => ({
  week: new Date(TODAY - (12 - w) * 7 * DAY),
  organic: Math.round(48 + w * 3.2 + rand() * 12),
  referral: Math.round(18 + w * 1.4 + rand() * 6),
  paid: Math.round(30 - w * 0.8 + rand() * 9),
}));

export type Cell = { day: string; hour: string; sessions: number | null };
export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export const HOURS = Array.from({ length: 24 }, (_, h) => String(h).padStart(2, "0"));

/** Active sessions by weekday and hour: office hours on weekdays, a quiet weekend. */
export const ACTIVITY: readonly Cell[] = WEEKDAYS.flatMap((day, d) =>
  HOURS.map((hour, h): Cell => {
    const office = Math.max(0, 1 - Math.abs(h - 13) / 6);
    const weekend = d >= 5 ? 0.25 : 1;
    const v = Math.round((office * 900 + 40 + rand() * 90) * weekend);
    return { day, hour, sessions: h < 6 && d >= 5 ? null : v };
  }),
);

/** Net new monthly revenue this month by source, in thousands of euros: what moved since last month. */
export const BRIDGE_START = 0;
export const BRIDGE = [
  { name: "New", value: 5.0 },
  { name: "Expansion", value: 3.1 },
  { name: "Contraction", value: -1.2 },
  { name: "Churn", value: -0.9 },
] as const;

/** Daily uptime for the last 60 days: every day met the objective but two. */
export const UPTIME: readonly number[] = Array.from({ length: 60 }, (_, d) =>
  d === 21 ? 98.9 : d === 47 ? 99.4 : Math.round((99.92 + rand() * 0.08) * 100) / 100,
);

/** A payment the hero's feed lands: who paid, on which plan, and what it adds to monthly revenue. */
export type Payment = {
  account: string;
  plan: Plan;
  /** Monthly recurring revenue the payment adds, in euros. */
  amount: number;
  kind: "new" | "upgrade" | "seats";
  text: string;
};

/** The payments the hero's feed lands one by one, in order; the list repeats. */
export const PAYMENTS: readonly Payment[] = [
  {
    account: "Juniper Bank",
    plan: "Enterprise",
    amount: 2400,
    kind: "upgrade",
    text: "upgraded to Enterprise",
  },
  {
    account: "Atlas Clinics",
    plan: "Business",
    amount: 890,
    kind: "new",
    text: "started paying after the trial",
  },
  { account: "Elm Street Media", plan: "Team", amount: 180, kind: "seats", text: "added 6 seats" },
  {
    account: "Ferrous Robotics",
    plan: "Enterprise",
    amount: 3200,
    kind: "new",
    text: "signed a yearly contract",
  },
  {
    account: "Nimbus Energy",
    plan: "Business",
    amount: 420,
    kind: "seats",
    text: "added 14 seats",
  },
  {
    account: "Ridgeway Motors",
    plan: "Business",
    amount: 760,
    kind: "new",
    text: "started paying after the trial",
  },
  {
    account: "Pinecrest Schools",
    plan: "Team",
    amount: 240,
    kind: "upgrade",
    text: "moved to yearly billing",
  },
  {
    account: "Sable Security",
    plan: "Enterprise",
    amount: 1850,
    kind: "seats",
    text: "added a second region",
  },
];

const churnBar = BRIDGE.find((b) => b.name === "Churn");
if (!churnBar) throw new Error("BRIDGE has no Churn bar");
const priorMonth = MRR.at(-2);
if (!priorMonth) throw new Error("MRR has no prior month");

/** Net revenue retention and monthly churn, as the hero and the guided session print them. Churn is the churn bar over last month's total, to 0.1 point. */
export const RATES = {
  retention: "118%",
  churn: `${Math.round((Math.abs(churnBar.value) / priorMonth.total) * 1000) / 10}%`,
} as const;
