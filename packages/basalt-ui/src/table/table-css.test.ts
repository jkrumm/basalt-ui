/**
 * `./table.css` is a published entry that a page with no Tailwind and no framework can import, so
 * the sheet stays plain CSS: no Tailwind directive, no import, everything but the leading layer-order statement in `@layer basalt.table`,
 * and it exists at the path the export map points at.
 */
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { checkTableCss, withTiers } from '../../scripts/gen-table-css'

const SHEET = readFileSync(new URL('./table.css', import.meta.url), 'utf8')
const withoutComments = SHEET.replaceAll(/\/\*[\s\S]*?\*\//g, '')

describe('table.css', () => {
  test('is the sheet the export map publishes', () => {
    const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'))
    expect(pkg.exports['./table.css']).toBe('./dist/table/table.css')
  })

  test('holds the phone tiers its generator writes, and a hand edit of one is refused and undone', () => {
    expect(checkTableCss(SHEET)).toEqual([])
    for (const line of [
      "[data-slot='table-root'][data-below='700'][data-phone='cards'] [data-footer-pick] {",
      "[data-below='always'][data-phone='columns'] col {",
    ]) {
      const edited = SHEET.replace(line, `${line}\n      color: inherit;`)
      expect(edited).not.toBe(SHEET)
      expect(checkTableCss(edited)).toHaveLength(1)
      expect(withTiers(edited)).toBe(SHEET)
    }
  })

  test('is plain CSS: no Tailwind directive and no import', () => {
    expect(withoutComments).not.toMatch(/@(source|apply|import|theme|utility|variant|plugin)\b/)
  })

  test('every rule sits in the basalt.table layer, after the order statement', () => {
    const outside = withoutComments.replace(/@layer basalt\.table \{[\s\S]*?^\}/m, '').trim()
    expect(outside).toBe('@layer ui-sdk, theme, base, basalt, components, utilities;')
  })

  test('states the layer order tailwind.css declares, so a chunk linked first keeps basalt above base', () => {
    const tailwind = readFileSync(new URL('../css/tailwind.css', import.meta.url), 'utf8')
    const order = /@layer [a-z, -]+;/.exec(tailwind)?.[0]
    expect(order).toBeDefined()
    expect(withoutComments.trimStart().startsWith(order ?? '')).toBe(true)
  })

  test('the scroller is positioned, so an absolute box in a cell cannot widen the document', () => {
    const rule = withoutComments.match(/\n  \[data-slot='table-scroller'\] \{([^}]*)\}/)
    expect(rule?.[1]).toContain('position: relative')
  })

  test('the empty or failed message row draws no list divider', () => {
    const rule = withoutComments.match(
      /\[data-slot='table-row'\]:has\(> \[data-message\]\) \{([^}]*)\}/,
    )
    expect(rule?.[1]).toContain('box-shadow: none !important')
  })

  test('a focused row draws the kit ring, never the browser default', () => {
    expect(withoutComments).toMatch(
      /\[data-slot='table-row'\]:focus-visible,[^{}]*\{\s*outline: 2px solid var\(--basalt-brand\)/,
    )
  })

  test('a pinned or tick cell takes the surface the table sits on, never the bare canvas', () => {
    const rule = withoutComments.match(
      /\[data-slot='table-cell'\]:is\(\[data-pin\], \[data-kind='tick'\], \[data-kind='row-number'\]\) \{([^}]*)\}/,
    )
    expect(rule).not.toBeNull()
    expect(rule?.[1]).toContain('background-color: var(--basalt-surface, var(--basalt-canvas))')
  })

  test('the phone projections: cards is a list row, fields the label-and-value grid, in every tier', () => {
    for (const below of ['480', '700', '800', 'always']) {
      const root = `[data-slot='table-root'][data-below='${below}']`
      const flat = withoutComments.replaceAll(/\s+/g, ' ')
      const block = flat.slice(
        flat.indexOf(`${root}:is([data-phone='cards'], [data-phone='fields'])`),
      )
      // fields keeps the header prefix and the stacked grid
      expect(block).toContain(
        `${root}[data-phone='fields'] [data-slot='table-cell'][data-label]::before`,
      )
      // a mono entity's id rides on the title line in every tier, with no header prefix
      expect(block).toContain(
        `${root}[data-phone='fields'] [data-slot='table-cell'][data-label]:has( [data-slot='table-entity-name'][data-monospace] )::before { content: none; }`,
      )
      // the list row never prints a header prefix: only the labelled fields do
      expect(block).not.toContain(
        `${root}[data-phone='cards'] [data-slot='table-cell'][data-label]`,
      )
      // the list row: one grid with the answering value at the end, the meta lines, the rest hidden
      expect(block).toContain(`${root}[data-phone='cards'] [data-slot='table-row'] {`)
      expect(block).toContain("[data-phone-meta='1']")
      expect(block).toContain("[data-phone-meta='2']")
      expect(block).toContain("[data-phone-meta='3']")
      expect(block).toContain('[data-phone-value]')
      // a sub that may wrap leaves the title's one line in every tier, never in the table
      expect(block).toContain(
        `${root}[data-phone='cards'] [data-sub-lines] [data-slot='table-entity-sub'] { white-space: normal; }`,
      )
      expect(block).toContain('var(--basalt-table-row-inset, calc(var(--basalt-space) * 4))')
      expect(block).toContain('min-height: calc(var(--basalt-space) * 14)')
    }
  })

  test('the phone card puts a mono entity name on the title line, never a mono sub line', () => {
    const selectors = withoutComments.match(/[^{}]*:has\([^)]*data-monospace[^)]*\)[^{]*\{/g) ?? []
    expect(selectors.length).toBeGreaterThan(0)
    for (const selector of selectors) expect(selector).toContain("table-entity-name']")
  })

  // Gated at the landed value: 3,467 bytes before the grid look (owner review 2), 3,979 with it, 4,136
  // with the finer fold steps of expression cycle 12, 4,273 with the 700 px step and the phone card's
  // padding and entity rules of expression cycle 13, 4,409 with the mono entity name on the card's title line
  // of expression cycle 14 (one rule pair in each of the three fold steps).
  // 4,450 until the `phone: 'columns'` tier (four container blocks, ~300 B) landed at 4,714; 4,803 with
  // the delta cell's clipped overflow and the columns tier's `!important` auto layout (expression cycle 16);
  // 4,872 with the mono id kept on one line in the four columns blocks (expression cycle 17); 4,930 with the
  // columns tier's head and state wrapping into the card (expression cycle 18); 5,063 with the tighter head
  // controls and cell gutters in its four blocks (expression cycle 19); 5,177 with the entity name that wraps in a table tier
  // (three container blocks, expression cycle 19), 5,209 with the virtual tables it leaves out; 5,782 with the
  // view's resize handle, row height, pinned edge shadow, row-number pin and footer pick (bench-table-view);
  // 6,234 with the rest state of an edit cell, the filler's lines in the grid and under the footer, and the
  // card's drawn edit control (bench-table-rest); 6,373 with a lamp's word and a stacked meter's parts shown
  // on the phone card, four container blocks (bench-table-reading); 6,807 with the list layout's one-line
  // rows and the gallery card's skipped paint (bench-view-layouts); 6,866 with the unclipped message row of an
  // empty or failed grid (Issue 3088); 6,931 with a grid table's cards at the container's width, one rule in
  // each of the four card tiers (Issue 3091); 6,959 with the three hover rules behind (hover: hover) (Issue 3206); 7,919 with the phone list row beside the fields grid; 8,005 with the inset ring of its Details door and the touch floor of a footer pick; 8,098 with the layer order stated first, so a chunk linked before the app's stylesheet keeps `basalt` above Tailwind's `base` (Issue 3231); 8,189 with an own cell's second line on one line in a virtual window (Issue 3613); 8,651 with the status grounds of a tinted cell, a toned header and an error row, a muted row, the current column and a run's group row (reach-table-types).
  // 9,347 with every property under `--basalt-*`, spacing written on `--basalt-space` and a reason on each
  // line the stylelint preset is waived on (Issue 3658); the waiver lines are 471 of those bytes, which a minifier drops.
  // 9,437 with the numbered pages and the size label hidden under 480px (Issue 3745).
  // 10,123 with the phone card's whole name, one-line meta figures and a drawable mark on a meta line in
  // each of the four card tiers (Issue 4029).
  // 10,485 with a walked spark's reading floating over its mark on a phone card in the four tiers (Issue 4062).
  // 10,682 with a phone card's third meta value on a line of its own in the four tiers (Issue 4852).
  // 10,815 with a loading phone row's bars sized and on their value's line in the four tiers (Issue 4891).
  // 10,878 with the message row of an empty or failed phone list drawing no divider (Issue 4948).
  // 10,889 with the kit ring on a focused row (Issue 4948).
  // 11,011 with a row state's text spoken once and its copies hidden in the four tiers (Issue 5088).
  // 11,155 with a row tone's bar, a full-height edge placed from the row (Issue 5133).
  // 11,302 with an entity sub that may wrap on a list row, one rule in each of the four card tiers and a
  // pair for the virtual window (Issue 6592).
  // 11,759 with a second meta value that keeps its change whole, seven rules in each of the four card tiers (Issue 7635).
  // 11,818 with a grid override for a row whose second value carries a change, one rule in each of the four card tiers (Issue 7815).
  // 11,972 with a two-line cell's inset and the tagged title's phone placement (Issue 9658).
  // 12,466 with a phone group row and summary row on one line each, six rules in each of the four card tiers (Issue 9675).
  // 12,485 with a columns table's value sub line wrapping, one selector in each of the four columns tiers (Issue 10332).
  // 12,534 with a mono entity's id on the title line of a fields row in the `always` tier, as in the other three (Issue 10812).
  // 12,601 with no vertical rule on a phone row, the filled grid's last cell included, in each card tier (Issue 11660).
  // 12,790 with the card title's Details door overhang reserved in each tier (the overflow clip of the title cell).
  // 12,875 with `wrap: true`'s one rule for a title that wraps on a phone card (Issue 12263).
  // 12,903 with the segments meter's data-name in the phone-card width rule (Issue 12308).
  // 13,115 with a plain second meta value keeping room beside a long first one, one rule in each of the four card tiers (Issue 12378).
  // 13,158 with a phone card's row menu keeping its own width beside long values, one rule for every tier (Issue 12453).
  // 13,778 with a long meter readout giving way inside the value column, two rules in each of the four card tiers (Issue 12486).
  // 13,983 with a phone group row sending its reduces to a second line beside a long value, one block in each card tier (Issue 12539).
  test('stays small: under 14,100 bytes gzipped', () => {
    expect(gzipSync(SHEET).length).toBeLessThan(14_100)
  })
})
