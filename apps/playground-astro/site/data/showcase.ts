/** The data of the showcase page: twelve weeks of deploys and the tables read from them. */
import type { SiteAgentTurn } from 'basalt-ui/static'

const START = Date.UTC(2026, 6, 6)
const WEEK_MS = 7 * 24 * 3_600_000
const DEPLOYS = [14, 18, 17, 22, 19, 25, 24, 28, 26, 31, 29, 34]
const ROLLBACKS = [2, 1, 3, 1, 2, 1, 0, 2, 1, 1, 0, 1]

export const WEEKS = DEPLOYS.map((deploys, i) => ({
  week: new Date(START + i * WEEK_MS).toISOString().slice(0, 10),
  deploys,
  rollbacks: ROLLBACKS[i] ?? 0,
}))

export const SERIES = [
  { key: 'deploys', label: 'Deploys' },
  { key: 'rollbacks', label: 'Rollbacks', color: 3 as const },
]

export const COLUMNS = [
  { key: 'week', label: 'Week', kind: 'date' as const },
  { key: 'deploys', label: 'Deploys', kind: 'number' as const },
  { key: 'rollbacks', label: 'Rollbacks', kind: 'number' as const },
]

export const RECENT = WEEKS.slice(-6)

/** One finished agent run, in seconds. */
export const RUN_SECONDS = 48

export const RUN = [
  {
    label: 'Fix the failing check',
    kind: 'agent' as const,
    start: 0,
    duration: RUN_SECONDS,
    children: [
      { label: 'Plan', kind: 'model' as const, start: 0, duration: 6 },
      {
        label: 'Search the code',
        kind: 'agent' as const,
        detail: 'subagent',
        start: 6,
        duration: 12,
        children: [
          { label: 'rg', start: 6, duration: 3 },
          { label: 'Read findings', kind: 'model' as const, start: 9, duration: 9 },
        ],
      },
      { label: 'Run tests', detail: 'exit 1', state: 'failed' as const, start: 18, duration: 9 },
      { label: 'Approval', kind: 'wait' as const, start: 27, duration: 11 },
      { label: 'Run tests', start: 38, duration: 10 },
    ],
  },
]

export const PLAN = [
  {
    label: 'Read the failing log',
    state: 'done' as const,
    stateLabel: 'Done',
    note: 'exit 1 in the check',
  },
  { label: 'Edit the page', state: 'running' as const, stateLabel: 'Running' },
  {
    label: 'Open the pull request',
    state: 'failed' as const,
    stateLabel: 'Failed',
    note: 'the branch is behind',
  },
  { label: 'Run the check again', state: 'queued' as const, stateLabel: 'Queued' },
]

export const TURNS = [
  { role: 'user', text: 'The lint check fails on the pricing page. Fix it.' },
  { role: 'agent', text: 'I run the check to see what it reports.' },
  {
    tool: 'bash',
    input: 'bun run lint',
    output: 'src/pages/pricing.tsx:12  basalt/color-literal  #0077bd',
    state: 'failed',
    stateLabel: 'Exit 1',
    duration: '4.1 s',
  },
  {
    tool: 'edit',
    input: 'src/pages/pricing.tsx',
    state: 'ok',
    stateLabel: 'Saved',
    duration: '0.2 s',
  },
  {
    tool: 'bash',
    input: 'bun run lint',
    output: '0 findings',
    state: 'ok',
    stateLabel: 'Passed',
    duration: '3.8 s',
  },
  {
    role: 'agent',
    text: 'One color literal. The page takes the brand token now and the check passes.',
  },
] satisfies SiteAgentTurn[]

export const MODES = {
  title: 'Static, enhanced or island',
  description:
    'What each way of reaching the reader costs, measured on this page by the Astro matrix.',
  caption: 'The three render modes compared',
  rowHeader: 'Mode',
  columns: [
    { key: 'static', label: 'Static', ours: true },
    { key: 'enhanced', label: 'Enhanced' },
    { key: 'island', label: 'Island' },
  ],
  rows: [
    {
      label: 'Directive',
      values: {
        static: 'None',
        enhanced: 'client:visible or client:idle',
        island: 'client:only or client:load',
      },
    },
    { label: 'Works with no script', values: { static: true, enhanced: true, island: false } },
    { label: 'Ships JavaScript', values: { static: false, enhanced: true, island: true } },
    {
      label: 'Layout shift when it arrives',
      values: { static: 'None', enhanced: 'None', island: 'None: the card loads first' },
    },
    {
      label: 'Parts on this page',
      values: {
        static: 'Stat cards, bars, meter, tabs, table',
        enhanced: 'A chart, a sortable table',
        island: 'A chart that measures its box',
      },
    },
  ],
}
