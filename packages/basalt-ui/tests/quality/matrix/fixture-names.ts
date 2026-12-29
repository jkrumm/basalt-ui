/**
 * The words a tour stop shows that stay as data in every language: fixture records (people, companies,
 * parts, deals, events, jobs, services, categories, rooms), brands, code names, acronyms and units.
 * `english.ts` reads every other Latin word as English.
 */
import { PRODUCT_CODES } from '../../../../../apps/playground/src/demo/untranslated'

const names = (list: string): string[] => list.trim().split(/\s*\|\s*/)

export const FIXTURE_NAMES: readonly string[] = [
  // brands, products and code names
  ...names(
    `Basalt | basalt-ui | basalt-ui.com | ReUI | TanStack Form | FormField | toSubmitErrors | place_order | bun | npm | demo | Bitcoin`,
  ),
  // acronyms and units
  ...names(
    `CBBI | MDX | URL | SLO | KPI | ROAS | API | UTC | USD | EUR | US | pcs | px | kg | min | h | Q2 | Q3 | bar | mm | RUPL/NUPL | RHODL Ratio | Puell Multiple | 2 Year MA | MVRV Z-Score`,
  ),
  // inventory records
  ...names(
    `Hex bolt M8 x 40, A2 stainless | Hex nut M12, zinc plated | Socket cap screw M6 x 20 | Spring washer M10, DIN 127 | Threaded insert M5, brass | Deep groove ball bearing 6204-2RS | Deep groove ball bearing 6206-ZZ | Tapered roller bearing 32010 | Linear bearing LM20UU | Pillow block UCP205 | O-ring 32 x 3, NBR 70 | Shaft seal 45 x 62 x 8, FKM | Gasket sheet 1.5 mm, aramid | Rod wiper 40 mm, PU | Hydraulic hose DN10, 2 m | Quick coupling 1/2 in, ISO A | Gear pump 8 cc/rev | Hydraulic oil HLP 46, 20 l | Pressure gauge 0 to 250 bar | Contactor 3-pole, 24 V coil | Proximity sensor M12, PNP | Cable gland M20, IP68 | Lithium cell 18650, 3.5 Ah | Terminal block 4 mm², grey`,
  ),
  // the titles of the latest supplier notes, on the start page
  ...names(
    `Gear pump lead time slips to week 51 | Q1 price review | Shaft seals leaking at 3 bar | Bearing certificates for the audit | Probation review: on-time rate 71 % | Sensor substitute approved | Customs hold on lithium cells | Consignment stock for fasteners | Pillow block casting marks | New contact for Atlas orders`,
  ),
  ...names(
    `Brenner Verbindungstechnik | Kaneda Precision | Nordlager Bearings | Atlas Seal Co. | Fluidra Hydraulik | Voltera Components | Mara Okafor | Tomás Ferreira | Priya Raman | Jonas Lindqvist | Katrin Brenner | Key account manager | Stuttgart, Germany | Erik Holm | Hannah Pryce | Lukas Gruber | Inês Carvalho | Haruto Kaneda`,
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
  // the products of the strip demo
  ...PRODUCT_CODES,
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
 * The reference mailbox's supplier correspondence, in the language its writer sent it: subjects and the
 * first line of each listed message (apps/playground/src/demo/ref-mail.ts), and the senders' initials.
 */
const MAIL: readonly string[] = [
  'EH',
  'HP',
  'LG',
  'KB',
  'IC',
  'HK',
  'Order confirmation PO-2026-0142',
  'we confirm PO-2026-0142 in full. The bearings leave Gothenburg on 1 December and arrive at your main warehouse on the 3rd.',
  'Lead time change for O-ring kits',
  'our compound supplier had a furnace outage. O-ring kits ORK-120 ship two weeks later than confirmed, on 15 December instead of 1 December.',
  'Invoice 2026-11873 for PO-2026-0131',
  'please find invoice 2026-11873 for PO-2026-0131 attached. Payment terms net 30.',
  'Re: Thread pitch on the M8 batch',
  'the dies were worn. We replace the 200 bolts free of charge; the new batch ships on Wednesday. Please return the faulty batch with the attached RMA.',
  'Price list 2027',
  'our price list for 2027 is attached. Connectors rise by 3.5 %, relays stay at 2026 prices. Orders placed before 31 December keep the current prices.',
  'Shipping documents PO-2026-0128',
  'the linear guides for PO-2026-0128 left Yokohama today. Bill of lading and packing list are attached. ETA Hamburg 18 December.',
  'Re: Sample request for sealed bearings',
  "Of course. They go out with tomorrow's shipment, no charge.",
  'Quality certificate for batch 4410',
  'as requested, the 3.1 certificate for batch 4410 is attached.',
  'Re: Hydraulic hoses, partial delivery',
  'Hello Mara, the remaining 40 leave on Friday. Sorry for the split.',
  'Framework agreement 2027',
  'attached is our draft for the 2027 framework agreement with the volume tiers we discussed. Could we review it in a call next week?',
  'Delivery note PO-2026-0117',
  'Delivery note for PO-2026-0117 attached.',
  'Re: Customs tariff code for guide rails',
  'The tariff code is 8482 99 00. It is also on the commercial invoice.',
  // the older monthly mail
  'We confirm the order in full. The confirmation is attached.',
  'Please find the invoice attached. Payment terms as agreed.',
  'The goods left our warehouse today. The delivery note is attached.',
  'The order ships one day earlier than confirmed.',
  'For the short delivery we credit the difference, see attached.',
]

/**
 * Ordinary words that are fixture records here (a category, a room, a tag, a channel). They count only
 * when a text is that word and nothing else, so an untranslated label never hides behind them.
 */
export const FIXTURE_TEXTS: ReadonlySet<string> = new Set([
  ...MAIL,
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
  // the argument names of the assistant's tool call
  'supplier',
  'lines',
  // the scatter chart's model lines
  'Atlas',
  'Nova',
  // the strip chart's product codes, one row each (apps/playground/src/demo/untranslated.ts)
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
])

/** Whole texts that are a fixture record with a number. */
export const FIXTURE_TEXT_PATTERNS: readonly RegExp[] = [
  /^(Floor|Booking) \d+$/,
  // a scatter point's name: a model and its effort level
  /^(Atlas [12]|Nova (Code|Mini)) (low|medium|high)$/,
  // the argument values of the assistant's tool call: a supplier id and its order lines
  /^sup-\d+$/,
  /^(\{"sku":"[\w-]+","qty":\d+\} ?)+$/,
  // the older mail's subjects, one per order
  /^(Order confirmation|Invoice|Delivery note|Re: Delivery date|Credit note) PO-2026-\d{4}$/,
]

/** Records no list names one by one: ids, web and mail addresses. */
export const FIXTURE_PATTERNS: readonly RegExp[] = [
  /\b(Wingtip|Proseware|Fabrikam|Litware|Northwind|Tailspin|Adatum|Contoso) (renewal|expansion|pilot|new seats)\b/g,
  /\bhttps?:\/\/\S+/g,
  /[\w.+-]+@[\w.-]+/g,
  /\b[\w-]+(\.[\w-]+)*\.example\b/g,
  /\b[A-Z]{2,4}-\d[\w-]*/g,
]
