import { describe, expect, test } from 'bun:test'

import { pseudoMessage, pseudoSource, pseudoText } from './pseudo-app'

const run = (code: string): string => pseudoSource(code, 'a.tsx')

describe('pseudoText', () => {
  test('accents, brackets and grows by 40 percent, keeping the outer space', () => {
    expect(pseudoText(' Retry ')).toBe(' [Ŕéţŕý~~] ')
    expect(pseudoText('—')).toBe('—')
  })

  test('a sentence grows by words it can wrap between', () => {
    const long = pseudoText('Nothing to show until the first run')
    expect(long.length).toBeGreaterThanOrEqual(Math.ceil(35 * 1.4))
    expect(long).not.toMatch(/~{6}/)
  })
})

describe('pseudoMessage', () => {
  test('grows a short sentence by 40 percent too', () => {
    expect(pseudoMessage('Save changes').length).toBeGreaterThanOrEqual(17)
  })

  test('accents words and plural arms, keeping placeholders and tags', () => {
    expect(pseudoMessage('<0>{name}</0>')).toBe('<0>{name}</0>')
    const out = pseudoMessage('{count, plural, one {# run} other {# runs}}')
    expect(out).toContain('{count, plural, one {# ŕûñ} other {# ŕûñš}}')
  })
})

describe('pseudoSource', () => {
  test('grows JSX text, child strings, text props and label fields', () => {
    const out = run(
      "export const A = ({ on }) => <p title=\"Open\" aria-label={on ? 'Yes' : 'No'}>Runs {on && 'live'}</p>\nexport const nav = [{ id: 'runs', label: 'Runs', value: 'all' }]\n",
    )
    expect(out).toContain('title={"[Ôþéñ~~]"}')
    expect(out).toContain('"[Ýéš~~]"')
    expect(out).toContain('[Ŕûñš~~] ')
    expect(out).toContain('"[ļîṽé~~]"')
    expect(out).toContain("id: 'runs', label: \"[Ŕûñš~~]\", value: 'all'")
  })

  test('grows a template around its holes and leaves classes, entities and keys', () => {
    const out = run(
      'export const A = ({ n }) => <p className="flex" data-x="raw" title={`${n} open runs`}>&nbsp;</p>\n',
    )
    expect(out).toContain('className="flex" data-x="raw"')
    expect(out).toContain('&nbsp;')
    expect(out).toMatch(/`\$\{n\} \[ôþéñ ŕûñš[ ~]*\]`/)
  })

  test('grows what a lazy label returns', () => {
    const out = run("export const nav = [{ label: () => 'Runs' }]\n")
    expect(out).toContain('() => "[Ŕûñš~~]"')
  })

  test('leaves macros and <Trans>, whose text is a message id', () => {
    const code = 'export const A = () => <p title={t`Open`}><Trans>Open <b>runs</b></Trans></p>\n'
    expect(run(code)).toBe(code)
  })

  test('leaves the machine values under a label key, in any shape', () => {
    const code =
      "export const search = { error: failed ? 'timeout' : none, period: [given ?? '7d'], total: `${days}d` }\n"
    expect(run(code)).toBe(code)
  })

  test('leaves a module with no text as it is', () => {
    const code = "export const keys = ['a', 'b']\n"
    expect(run(code)).toBe(code)
  })
})
