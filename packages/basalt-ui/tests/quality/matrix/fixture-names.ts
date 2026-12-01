/**
 * The words a tour stop shows that stay as data in every language: fixture records (people, companies,
 * parts, deals, events, jobs, services, categories, rooms), brands, code names, acronyms and units.
 * `english.ts` reads every other Latin word as English.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { PLAYGROUND } from './routes'

/** The part names under each line of the landing: code identifiers, read from its own lists. */
const landingParts = (): string[] =>
  ['src/demo/tour.ts', 'src/routes/index.tsx'].flatMap((file) =>
    [...readFileSync(join(PLAYGROUND, file), 'utf8').matchAll(/parts:\s*'([^']+)'/g)].map(
      (match) => match[1] as string,
    ),
  )

const names = (list: string): string[] => list.trim().split(/\s*\|\s*/)

export const FIXTURE_NAMES: readonly string[] = [
  ...landingParts(),
  // brands, products and code names
  ...names(
    `Basalt | basalt-ui | ReUI | TanStack Form | FormField | toSubmitErrors | bun | npm | demo | Bitcoin`,
  ),
  // acronyms and units
  ...names(
    `CBBI | MDX | URL | SLO | KPI | ROAS | API | UTC | USD | EUR | US | pcs | px | kg | min | h | Q2 | Q3 | bar | mm | RUPL/NUPL | RHODL Ratio | Puell Multiple | 2 Year MA | MVRV Z-Score`,
  ),
  // inventory records
  ...names(
    `Hex bolt M8 x 40, A2 stainless | Hex nut M12, zinc plated | Socket cap screw M6 x 20 | Spring washer M10, DIN 127 | Threaded insert M5, brass | Deep groove ball bearing 6204-2RS | Deep groove ball bearing 6206-ZZ | Tapered roller bearing 32010 | Linear bearing LM20UU | Pillow block UCP205 | O-ring 32 x 3, NBR 70 | Shaft seal 45 x 62 x 8, FKM | Gasket sheet 1.5 mm, aramid | Rod wiper 40 mm, PU | Hydraulic hose DN10, 2 m | Quick coupling 1/2 in, ISO A | Gear pump 8 cc/rev | Hydraulic oil HLP 46, 20 l | Pressure gauge 0 to 250 bar | Contactor 3-pole, 24 V coil | Proximity sensor M12, PNP | Cable gland M20, IP68 | Lithium cell 18650, 3.5 Ah | Terminal block 4 mm², grey`,
  ),
  ...names(
    `Brenner Verbindungstechnik | Kaneda Precision | Nordlager Bearings | Atlas Seal Co. | Fluidra Hydraulik | Voltera Components | Mara Okafor | Tomás Ferreira | Priya Raman | Jonas Lindqvist | Katrin Brenner | Key account manager | Stuttgart, Germany`,
  ),
  // bookings, rooms and notes
  ...names(
    `Northwind Traders | Acme Logistics | Globex GmbH | Initech | Umbrella Retail | Hooli Systems | Stark Components | Wayne Freight | Counterparty Holdings International Limited`,
  ),
  ...names(
    `Renewal call | Pricing review | Security questionnaire | Onboarding handover | Ada Lovelace | Alan Turing | Grace Hopper | Linus Torvalds`,
  ),
  // deals
  ...names(`Wingtip | Proseware | Fabrikam | Litware | Northwind | Tailspin | Adatum | Contoso`),
  // services, teams and deploys
  ...names(
    `checkout | search-api | search | ledger | billing | auth | notifications | Europe/Berlin | America/New_York | Ada | Lin | Sam | Mo | closed: search answered 503 after 2.8.1 | closed: billing webhooks retried for 40 minutes`,
  ),
  // models, calendar events, jobs and campaigns
  ...names(
    `Atlas Large | Atlas Fast | Nova Code | Lumen Embed | Lumen Lite | API cleanup | Plan the release | Design review | 1:1 with Anna | Customer call | Sprint planning | All-hands | Inbox and reviews | Hiring sync | Retro prep | Architecture review | Roadmap workshop | Interview debrief | Vendor sync | Pairing session | Lunch and learn | Board prep | Wrap-up | Bank appointment | Migration deep work | Code review | Quarterly review | Team sync | Vendor demo | Candidate interview | Metrics review`,
  ),
  ...names(
    `Import settlement files | settlements:import | Drain webhook retries | retries:drain | Rebuild search index | reindex merchants | Expire stale holds | holds:expire | Rotate signing keys | keys:rotate | Glacier gloves price drop | Ember stove creators | Meadow hammock retargeting | Harbor duffel winback`,
  ),
]

/**
 * Ordinary words that are fixture records here (a category, a room, a tag, a channel). They count only
 * when a text is that word and nothing else, so an untranslated label never hides behind them.
 */
export const FIXTURE_TEXTS: ReadonlySet<string> = new Set([
  'Search',
  'Payments',
  'Software',
  'Travel',
  'Kitchen',
  'Lunch',
  'Floor',
  'Booking',
  'Tax',
  'Housing',
  'Food',
  'Nursery',
  'Hall',
  'Basement',
  'Cellar',
  'Dentist',
  'Physio',
  'Standup',
  'Founder',
  'Engineer',
  'Admiral',
  'Maintainer',
  'renewal',
  'enterprise',
  'priority',
  'legal',
  'pricing',
  'security',
  'onboarding',
  'handover',
  'expansion',
  'pilot',
  'new seats',
  'Master bedroom',
  'Guest bedroom',
  'Living room',
  'Boiler room',
])

/** Whole texts that are a fixture record with a number. */
export const FIXTURE_TEXT_PATTERNS: readonly RegExp[] = [/^(Floor|Booking) \d+$/]

/** Records no list names one by one: ids, web and mail addresses. */
export const FIXTURE_PATTERNS: readonly RegExp[] = [
  /\b(Wingtip|Proseware|Fabrikam|Litware|Northwind|Tailspin|Adatum|Contoso) (renewal|expansion|pilot|new seats)\b/g,
  /\bhttps?:\/\/\S+/g,
  /[\w.+-]+@[\w.-]+/g,
  /\b[\w-]+(\.[\w-]+)*\.example\b/g,
  /\b[A-Z]{2,4}-\d[\w-]*/g,
]
