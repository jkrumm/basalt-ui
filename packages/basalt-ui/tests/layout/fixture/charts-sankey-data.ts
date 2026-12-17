/**
 * The graph of the `charts-sankey` fixture (plan row cl-bu-sankey): one total, four stages, six teams and
 * twenty-four categories of very uneven size, so the smallest nodes are a fraction of a pixel tall.
 * Shared by the fixture and `charts-sankey.browser.test.ts`.
 */
export type Status = 'good' | 'warn' | 'bad' | 'neutral'
export type Stage = { id: string; name: string; status: Status }
export type Flow = { from: string; to: string; count: number }

const CATEGORIES: readonly [string, number][] = [
  ['Checkout errors', 412],
  ['Login', 268],
  ['Invoices', 190],
  ['Search', 141],
  ['Onboarding', 118],
  ['Imports', 96],
  ['Exports', 74],
  ['Billing', 61],
  ['Notifications', 52],
  ['Permissions', 44],
  ['Reports', 37],
  ['Sync', 31],
  ['Webhooks', 27],
  ['Mobile', 23],
  ['Settings', 20],
  ['Email', 17],
  ['Audit log', 15],
  ['API keys', 13],
  ['Uploads', 11],
  ['Calendar', 10],
  ['Tags', 4],
  ['Filters', 3],
  ['Themes', 2],
  ['Fonts', 1],
]
const TEAMS = ['Payments', 'Platform', 'Growth', 'Support', 'Data', 'Design']
const STAGES: readonly Stage[] = [
  { id: 'new', name: 'New', status: 'neutral' },
  { id: 'triage', name: 'In triage', status: 'warn' },
  { id: 'active', name: 'In progress', status: 'good' },
  { id: 'blocked', name: 'Blocked', status: 'bad' },
]
const STAGE_OF_TEAM = ['active', 'blocked', 'new', 'triage', 'active', 'new']
const STATUSES: readonly Status[] = ['good', 'good', 'warn', 'good', 'bad', 'neutral']

export const ROOT = 'all'
const teamId = (i: number): string => `team:${TEAMS[i]}`

export const NODES: readonly Stage[] = [
  { id: ROOT, name: 'Open items', status: 'neutral' },
  ...STAGES,
  ...TEAMS.map((name, i): Stage => ({ id: teamId(i), name, status: 'neutral' })),
  ...CATEGORIES.map(([name], i): Stage => ({
    id: `cat:${name}`,
    name,
    status: STATUSES[(i * 5) % STATUSES.length]!,
  })),
]

const TEAM_OF = (i: number): number => (i * 7) % TEAMS.length
const teamTotals = TEAMS.map((_, t) =>
  CATEGORIES.reduce((sum, [, n], i) => sum + (TEAM_OF(i) === t ? n : 0), 0),
)

export const FLOWS: readonly Flow[] = [
  ...STAGES.map((s): Flow => ({
    from: ROOT,
    to: s.id,
    count: TEAMS.reduce((sum, _, t) => sum + (STAGE_OF_TEAM[t] === s.id ? teamTotals[t]! : 0), 0),
  })).filter((f) => f.count > 0),
  ...TEAMS.map((_, t): Flow => ({ from: STAGE_OF_TEAM[t]!, to: teamId(t), count: teamTotals[t]! })),
  ...CATEGORIES.map(([name, count], i): Flow => ({
    from: teamId(TEAM_OF(i)),
    to: `cat:${name}`,
    count,
  })),
]
