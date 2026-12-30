/**
 * Text no reader translates: the product's name, units, codes and code samples. A literal that is
 * none of these belongs in a catalogue (`i18n.ts`).
 */
export const BRAND = 'Basalt'

/** The products of the strip demo. */
export const PRODUCT_CODES: readonly string[] = [
  'atlas',
  'beacon',
  'cinder',
  'delta',
  'ember',
  'fjord',
  'grove',
  'harbor',
  'inlet',
  'juniper',
  'kestrel',
  'lagoon',
  'mesa',
  'nimbus',
]
/** The library's site, a name a reader reads as an address. */
export const SITE = 'basalt-ui.com'
/** The invented workspaces of the shell's switcher. */
export const WORKSPACE_NAMES = { acme: 'Acme Corp', globex: 'Globex' } as const

/** The codes a reader reads as units of a window or a range, the same in every language. */
export const WINDOW_CODES = { '7d': '7D', '30d': '30D', '90d': '90D', '1y': '1Y' } as const
export const RANGE_CODES = { '4w': '4W', '13w': '13W', '26w': '26W' } as const

/** The workspace slug a person types to confirm its deletion: a compared value, not copy. */
export const WORKSPACE_SLUG = 'acme'
export const ZONE_BERLIN = 'Europe/Berlin'
export const ZONE_LONDON = 'Europe/London'
export const ZONE_NEW_YORK = 'America/New York'
export const URL_PREFIX = 'https://'
export const URL_SAMPLE = 'example.com/acme'
export const ZOOM_LEVEL = '100 %'

/**
 * Fixture records of the option lists: place names, people, agents. None is a sentence a reader translates.
 */
export const LIST_RECORDS = {
  frankfurt: 'Frankfurt',
  dublin: 'Dublin',
  stockholm: 'Stockholm',
  virginia: 'Virginia',
  oregon: 'Oregon',
  saoPaulo: 'São Paulo',
  tokyo: 'Tokyo',
  singapore: 'Singapore',
  sydney: 'Sydney',
  planner: 'Planner',
  reviewer: 'Reviewer',
  writer: 'Writer',
  ada: 'Ada Byrne',
  jonas: 'Jonas Eck',
  mira: 'Mira Holt',
  sam: 'Sam Ortiz',
} as const

/** The plan tiers, named as the product names them. */
export const PLAN_NAMES = { free: 'Free', pro: 'Pro', scale: 'Scale' } as const

/** Example values a placeholder or an addon shows: an address, a host, a count, an image, a currency and a unit. */
export const SAMPLE = {
  email: 'name@company.com',
  host: 'example.com',
  timeout: '5000',
  budget: '1200',
  image: 'node:22-alpine',
  currency: 'EUR',
  unitMs: 'ms',
  urlPrefix: 'https://',
} as const

/** A record's title on the overlays page: an id, not a sentence. */
export const DOCK_RECORD = 'Issue 12'

/** The avatars page's fixture records (people, companies, a team, an id, a domain, a region code) and the
 * component names it titles its sections with: none is a sentence a reader translates. */
export const AVATAR_LITERALS = {
  ada: 'Ada Lovelace',
  adaRole: 'Head of Engineering',
  alan: 'Alan Turing',
  acme: 'Acme',
  acmeIndustries: 'Acme Industries',
  acmeDomain: 'acme.example.com',
  emea: 'EMEA',
  longName: 'A company name too long for its column',
  longDomain: 'a-very-long-domain-name.example.com',
  platformTeam: 'Platform team',
  partAvatar: 'Avatar',
  partStack: 'AvatarStack',
  partTitle: 'EntityTitle',
  partChip: 'EntityChip',
} as const

/** The frames page's codes and fixture names: periods, units, a region, a team, a plan, a collection and figures. */
export const FRAME_LITERALS = {
  d7: '7D',
  d28: '28D',
  d30: '30D',
  d90: '90D',
  y1: '1Y',
  eu: 'EU',
  us: 'US',
  eth: 'ETH',
  payments: 'Payments',
  platform: 'Platform',
  teamPlan: 'Team plan',
  collection: 'Lumen Keys',
  largestSub: 'Egress, EU',
  volume: '$21.46M',
} as const

/** The slug a team URL example shows: a code sample, not a sentence. */
export const SLUG_EXAMPLE = 'example.com/platform'

/** The fixture's project names: records, shown as their own names. */
export const PROJECT_NAMES = { argo: 'argo', orion: 'orion', pearl: 'pearl' }

/** Codes a reader sees as they are: a time span, a currency, a quarter and an index's name. */
export const SPAN_3M = '3M'
export const SPAN_6M = '6M'
export const SPAN_1Y = '1Y'
export const SPAN_4Y = '4Y'
export const SPAN_10Y = '10Y'
export const CURRENCY_USD = 'USD'
export const QUARTER_Q2 = 'Q2'
export const INDEX_CBBI = 'CBBI'

/** The energy price unit: a unit a reader sees, not a word to translate. */
export const PRICE_UNIT = '€/kWh'

/** The two invented model lines of the `/charts` scatter. */
export const ATLAS = 'Atlas'
export const NOVA = 'Nova'

/** Fixture records of the flat row scenario: an invented factory's changes. */
export const FLAT_ROWS = {
  names: [
    'Mailbox filter',
    'Drafts have their own tab',
    'A long name that takes the whole row when nothing else asks for the room beside it',
    'Search finds a sender',
    'The rail keeps its order',
  ],
  products: ['Argo', 'Rollhook', 'Basalt'],
  seat: 'Sonnet, medium',
  writes: 'Writes the test for two filters',
  waits: 'Waits for the machine',
  building: 'building',
  stuck: 'stuck',
  pace: 'Time taken against the usual 20 minutes',
  broken: 'broken',
  fault: 'Argo does not answer',
  since: 'Since 12:41.',
  goBack: 'Go back',
  groupBuilding: 'Building',
  groupChecking: 'Checking',
  groupAside: 'Set aside',
  empty: 'Nothing is yours.',
  actStop: 'Stop',
  actNext: 'Build it next',
  slotsList: 'Waiting for you',
  question: 'Ship the new filter today?',
  yes: 'Yes',
  later: 'Later',
  words: 'Your words',
  wordsHint: 'Why, if you like',
  queued: 'Search finds a sender',
  behind: 'behind 1 landing',
  undo: 'Undo',
  look: 'Look',
  broken72: 'A picture that could not load',
  opens: 'Opens beside the list',
} as const

/** The rail list's fixture words (`/kit/rail-list`): the data of a demo, not the app's copy. */
export const RAIL_LIST_HEADING = 'Products'
export const RAIL_LIST_MORE = 'All 18'
export const RAIL_LIST_PIN = 'Pin in the rail'
export const RAIL_LIST_END = 'End the chat'
export const RAIL_LIST_SHARED = 'Shared'
