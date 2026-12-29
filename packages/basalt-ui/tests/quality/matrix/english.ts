/**
 * "No English word" on a tour stop in German or Simplified Chinese (rc-playground-languages). Fixture
 * records (names, codes, ids, units) stay as data and are listed in `fixture-names.ts`.
 *
 * Chinese: any visible run of Latin letters that is not listed is English. German shares the alphabet,
 * so there a visible text fails when it is an English message whose German differs, or holds an
 * English function word German does not have.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Page } from 'playwright-core'
import {
  FIXTURE_NAMES,
  FIXTURE_PATTERNS,
  FIXTURE_TEXTS,
  FIXTURE_TEXT_PATTERNS,
} from './fixture-names'
import { PLAYGROUND } from './routes'

/**
 * The pages read for English, by the matrix's route path, with the address a reader opens: every
 * destination of the demo nav's tour (`routes.test.ts` holds the two together), and translated pages
 * reached by URL alone.
 */
export const TOUR_STOPS: Readonly<Record<string, string>> = {
  '/': '/',
  '/ref/parts': '/ref/parts',
  '/all': '/all',
  '/table': '/table',
  '/kit/board': '/kit/board',
  '/ref/suppliers/12': '/ref/suppliers/sup-1',
  '/ref/settings': '/ref/settings',
  '/kit/forms/whole': '/kit/forms/whole',
  '/kit/dashboard': '/kit/dashboard',
  '/charts': '/charts',
  '/ref/mail': '/ref/mail',
  '/ref/assistant': '/ref/assistant',
  '/kit/content': '/kit/content',
  '/kit/states': '/kit/states',
}

export const ENGLISH_LANGUAGES = ['de', 'zh-Hans'] as const
export type EnglishLanguage = (typeof ENGLISH_LANGUAGES)[number]

export const readsEnglish = (language: string): language is EnglishLanguage =>
  (ENGLISH_LANGUAGES as readonly string[]).includes(language)

/** Words English has and German does not. */
const ENGLISH_ONLY = /\b(the|and|of|with|your|this|that|are|not|from|for|by|to|is|no|new|all)\b/i

/** Every English message whose German says something else. */
function untranslatedSources(): string[] {
  const dir = join(PLAYGROUND, 'src/locales')
  const same = new Set<string>()
  const differs = new Set<string>()
  const quoted = (line: string): string => JSON.parse(line.slice(line.indexOf('"'))) as string
  for (const group of readdirSync(dir)) {
    const blocks = readFileSync(join(dir, group, 'de.po'), 'utf8').split('\n\n')
    for (const block of blocks) {
      let key: 'id' | 'str' | undefined
      const entry = { id: '', str: '' }
      for (const line of block.split('\n')) {
        if (line.startsWith('msgid ')) key = 'id'
        else if (line.startsWith('msgstr ')) key = 'str'
        else if (!line.startsWith('"')) continue
        if (key) entry[key] += quoted(line)
      }
      if (entry.id === '') continue
      ;(entry.id === entry.str ? same : differs).add(entry.id)
    }
  }
  return [...differs].filter((text) => !same.has(text))
}

let sources: string[] | undefined

/** The visible texts of the page that read as English. */
export async function englishOnPage(page: Page, language: EnglishLanguage): Promise<string[]> {
  sources ??= untranslatedSources()
  const texts = await page.evaluate(() => {
    const out: string[] = []
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
      const text = (node.textContent ?? '').replace(/\s+/g, ' ').trim()
      const el = node.parentElement
      if (text === '' || el === null) continue
      // Code is a sample, not a word the reader is told something with.
      if (el.closest('code, pre, kbd, script, style, [aria-hidden="true"] svg') !== null) continue
      if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
      const box = el.getBoundingClientRect()
      if (box.width <= 1 || box.height <= 1) continue
      out.push(text)
    }
    return out
  })
  const listed = [...FIXTURE_NAMES].toSorted((a, b) => b.length - a.length)
  const without = (text: string): string =>
    listed.reduce(
      (rest, name) =>
        rest.replace(
          new RegExp(
            `(?<![\\p{Script=Latin}])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{Script=Latin}])`,
            'gu',
          ),
          ' ',
        ),
      FIXTURE_PATTERNS.reduce((rest, pattern) => rest.replace(pattern, ' '), text),
    )
  const known = new Set(sources)
  return [...new Set(texts)].filter((text) => {
    if (FIXTURE_TEXTS.has(text) || FIXTURE_TEXT_PATTERNS.some((pattern) => pattern.test(text))) {
      return false
    }
    const rest = without(text).trim()
    if (language === 'zh-Hans') return /\p{Script=Latin}{2,}/u.test(rest)
    return rest !== '' && (known.has(text) || ENGLISH_ONLY.test(rest))
  })
}
