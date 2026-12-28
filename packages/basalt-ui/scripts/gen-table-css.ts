#!/usr/bin/env bun
/**
 * Write the phone tiers of `src/table/table.css` from one card template and one columns template. A container query
 * cannot read its threshold from the row, so the sheet repeats both blocks for every `data-below` value: edit them
 * here, never in the sheet. The rest of the sheet is written by hand and stays as it is.
 *
 * Usage: bun packages/basalt-ui/scripts/gen-table-css.ts
 * `make gen-check` (`gen-check.ts`) and `src/table/table-css.test.ts` fail on drift.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

export const TABLE_SHEET = resolve(import.meta.dirname, '..', 'src', 'table', 'table.css')

/** The container query of each `data-below` value; `always` holds at every width. */
const CONTAINER = {
  '480': '(max-width: 479.9px)',
  '700': '(max-width: 699.9px)',
  '800': '(max-width: 799.9px)',
  always: '(width >= 0px)',
} as const

type Below = keyof typeof CONTAINER

/** What both phone rows share, then the label-and-value grid (`fields`). */
const fieldsRules = (
  below: Below,
): string => `    /* a phone row: a list row (cards) or a label-and-value grid (fields); the rules both share */
    [data-slot='table-root'][data-below='${below}']:is([data-phone='cards'], [data-phone='fields'])
      [data-slot='table-header'] {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
    [data-slot='table-root'][data-below='${below}']:is([data-phone='cards'], [data-phone='fields'])
      :is([data-slot='table'], [data-slot='table-body']) {
      display: block;
    }
    /* the head's controls are out of the tab order with the head (sort lives in the toolbar here) */
    [data-slot='table-root'][data-below='${below}']:is([data-phone='cards'], [data-phone='fields'])
      [data-slot='table-header']
      :is(button, [role='checkbox'], input, [role='separator']) {
      visibility: hidden;
    }
    /* a phone row draws its edit slot as the control it is */
    [data-slot='table-root'][data-below='${below}']:is([data-phone='cards'], [data-phone='fields'])
      [data-slot='table-select-cell'] {
      --basalt-table-edit-line: var(--basalt-input);
      --basalt-table-edit-ground: var(--basalt-canvas);
      --basalt-table-edit-chevron: 1;
    }
    [data-slot='table-root'][data-below='${below}']:is([data-phone='cards'], [data-phone='fields'])
      colgroup,
    [data-slot='table-root'][data-below='${below}']:is([data-phone='cards'], [data-phone='fields'])
      [data-slot='table-row']::after {
      display: none;
    }
    [data-slot='table-root'][data-below='${below}']:is([data-phone='cards'], [data-phone='fields'])
      [data-slot='table-row'][data-level] {
      /* stylelint-disable-next-line declaration-property-value-disallowed-list -- the indent is computed from the row's tree level */
      padding-inline-start: calc(
        var(--basalt-table-row-inset, calc(var(--basalt-space) * 4)) + var(--basalt-space) * 4 *
          (var(--basalt-table-level, 1) - 1)
      );
    }
    [data-slot='table-root'][data-below='${below}']:is([data-phone='cards'], [data-phone='fields'])
      [data-slot='table-tree-lead'] {
      padding-inline-start: 0;
    }
    [data-slot='table-root'][data-below='${below}']:is([data-phone='cards'], [data-phone='fields'])
      [data-slot='table-tree-spacer'] {
      display: none;
    }
    [data-slot='table-root'][data-below='${below}']:is([data-phone='cards'], [data-phone='fields'])
      [data-slot='table-cell'] {
      display: block;
      background: none;
      grid-column: 1 / -1;
      min-width: 0;
      padding: 0 !important;
      overflow: visible;
      border-bottom-width: 0 !important;
      border-inline-end-width: 0 !important;
      white-space: normal !important;
      overflow-wrap: anywhere;
    }
    /* a filled grid closes its last column with a rule; a phone row has no columns */
    [data-slot='table-root'][data-below='${below}']:is(
        [data-phone='cards'],
        [data-phone='fields']
      )[data-variant='grid'][data-fill]
      [data-slot='table-row']
      > :last-child {
      border-inline-end-width: 0 !important;
    }
    [data-slot='table-root'][data-below='${below}']:is([data-phone='cards'], [data-phone='fields'])
      [data-slot='table-cell'][data-priority='3'] {
      display: block;
    }
    /* a figure keeps the unit its column header carried, on the figure's own line */
    [data-slot='table-root'][data-below='${below}']:is([data-phone='cards'], [data-phone='fields'])
      [data-slot='table-cell']
      [data-figure-unit]::after {
      content: attr(data-figure-unit);
      color: var(--basalt-ink-muted);
    }
    /* a column that declared \`card: 'hidden'\` is drawn in the table and left off the phone row */
    [data-slot='table-root'][data-below='${below}']:is([data-phone='cards'], [data-phone='fields'])
      [data-slot='table-cell'][data-card='hidden'] {
      display: none;
    }
    /* a list the height clipped says how many rows it shows */
    [data-slot='table-root'][data-below='${below}']:is([data-phone='cards'], [data-phone='fields'])
      [data-slot='table-rows-shown'] {
      display: block;
    }
    [data-slot='table-root'][data-below='${below}']:is([data-phone='cards'], [data-phone='fields'])
      [data-slot='table-cell'][colspan] {
      grid-column: 1 / -1;
    }
    /* a grid table drawn as a phone row keeps no sideways scroll or pinned column */
    [data-slot='table-root'][data-below='${below}']:is(
        [data-phone='cards'],
        [data-phone='fields']
      )[data-variant='grid']
      :is([data-slot='table'], [data-pin], [data-kind='tick'], [data-kind='row-number']) {
      min-width: 0;
      position: static;
    }

    /* a group row is one line: tick, disclosure with value and count, the reduces at the end. A value too long
       for that keeps the line and sends the reduces to the next, and wraps when it is longer than the line */
    [data-slot='table-root'][data-below='${below}']:is([data-phone='cards'], [data-phone='fields'])
      [data-slot='table-row'][data-group] {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: flex-end;
      gap: var(--basalt-space) calc(var(--basalt-space) * 3);
      & > :empty {
        display: none;
      }
      & > [data-kind='tick'] {
        flex: none;
        width: calc(var(--basalt-space) * 4);
      }
      & > :has(> [data-slot='table-group']) {
        flex: 1 1 auto;
      }
      /* short of the whole line, so it never drops under the tick */
      & > [data-kind='tick'] ~ :has(> [data-slot='table-group']) {
        max-width: calc(100% - var(--basalt-space) * 7);
      }
      /* a summary takes what is left and never pushes the reduces down on its own */
      & [data-slot='table-group-summary'] {
        contain: inline-size;
        min-width: calc(var(--basalt-space) * 16);
      }
      /* a virtual window keeps one row size */
      & :is([data-slot='table-group-label'], [data-slot='table-group-label'] *):not([data-virtual] *) {
        white-space: normal !important;
        text-align: start;
      }
    }
    /* the summary row is one line too: its name at the start, the reduces where the group rows end theirs;
       an empty pick is a hover door, which a phone has no way to show */
    [data-slot='table-root'][data-below='${below}']:is([data-phone='cards'], [data-phone='fields'])
      [data-slot='table-footer'] {
      display: block;
    }
    [data-slot='table-root'][data-below='${below}']:is([data-phone='cards'], [data-phone='fields'])
      [data-slot='table-row'][data-footer] {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: flex-end;
      gap: var(--basalt-space) calc(var(--basalt-space) * 3);
      padding: calc(var(--basalt-space) * 3)
        var(--basalt-table-row-inset, calc(var(--basalt-space) * 4));
    }
    [data-slot='table-root'][data-below='${below}']:is([data-phone='cards'], [data-phone='fields'])
      [data-slot='table-row'][data-footer]
      > [data-slot='table-cell']:is(:empty, :has(> [data-quiet])) {
      display: none;
    }
    [data-slot='table-root'][data-below='${below}']:is([data-phone='cards'], [data-phone='fields'])
      [data-slot='table-row'][data-footer]
      > [data-slot='table-cell']:not(:has([data-slot='table-footer-item'])) {
      margin-inline-end: auto;
    }
    [data-slot='table-root'][data-below='${below}']:is([data-phone='cards'], [data-phone='fields'])
      [data-slot='table-footer-item'] {
      display: flex;
      align-items: baseline;
      gap: calc(var(--basalt-space) * 1.5);
    }
    /* fields: every value is a line of its own, named by its column header */
    [data-slot='table-root'][data-below='${below}'][data-phone='fields'] [data-slot='table-row'] {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      align-items: center;
      gap: var(--basalt-space) calc(var(--basalt-space) * 3);
      padding: calc(var(--basalt-space) * 3)
        var(--basalt-table-row-inset, calc(var(--basalt-space) * 4));
      height: auto !important;
      /* stylelint-disable-next-line declaration-property-value-allowed-list -- a line drawn as an inset shadow takes no layout, and no shadow token is inset */
      box-shadow: inset 0 -1px 0 var(--basalt-hairline);
    }
    /* a lamp's word and a stacked meter's parts, heard in the table, are read on the field */
    [data-slot='table-root'][data-below='${below}'][data-phone='fields']
      :is([data-slot='table-lamp-word'], [data-slot='table-meter-parts']) {
      position: static !important;
      width: auto !important;
      height: auto !important;
      margin: 0 !important;
      overflow: visible !important;
      clip-path: none !important;
      white-space: nowrap !important;
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='fields'] [data-slot='table-entity'] {
      display: inline-flex !important;
      flex-wrap: wrap;
      max-width: 100%;
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='fields']
      [data-slot='table-cell'][data-identity] {
      grid-column: 1;
      font-weight: 500;
    }
    /* a value placed in the field list says which column it is */
    [data-slot='table-root'][data-below='${below}'][data-phone='fields']
      [data-slot='table-cell'][data-label]::before {
      content: attr(data-label) ': ';
      color: var(--basalt-ink-muted);
    }
    /* a labelled value reads from the row's start, a number or a boolean included */
    [data-slot='table-root'][data-below='${below}'][data-phone='fields']
      [data-slot='table-cell'][data-label] {
      text-align: start !important;
    }`

/** A mono entity's id on the title line of a `fields` row. */
const monoIdRules = (
  below: Below,
): string => `    /* a mono entity's id rides on the row's title line, in the mono face, with no labelled line of its own */
    [data-slot='table-root'][data-below='${below}'][data-phone='fields']
      [data-slot='table-cell'][data-label]:has([data-slot='table-entity-name'][data-monospace]) {
      grid-column: 2;
      grid-row: 1;
      justify-self: end;
      max-width: 100%;
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='fields']
      [data-slot='table-cell'][data-label]:has(
        [data-slot='table-entity-name'][data-monospace]
      )::before {
      content: none;
    }`

/** Where a `fields` row places its actions and its tick. */
const fieldsPlacement = (
  below: Below,
): string => `    [data-slot='table-root'][data-below='${below}'][data-phone='fields']
      [data-slot='table-cell'][data-kind='actions'] {
      grid-column: 2;
      grid-row: 1;
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='fields']
      [data-slot='table-cell'][data-kind='tick'] {
      grid-column: 1;
      grid-row: 1;
    }`

const CARDS_HEAD = `    /* cards: a list row. The title over its muted meta values (\`data-phone-meta\`, from the plan; two, or three),
       the answering value at the end, centred over both lines; every other column is behind the tap */`

/** A row with two meta values: the second reserves `floor` spacing units beside a long first one; a mark, a change
 *  and tags claim theirs below or not at all. */
const secondFloor = (
  below: Below,
  value: string,
  floor: number,
): string => `    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-row']:not([data-group]):has([data-phone-meta='1']):has(
        [data-phone-meta='2']:not([data-kind='spark'], [data-kind='meter'], [data-kind='progress'])
      )${value}:not(
        :has(
          [data-phone-meta='1'] [data-slot='table-cell-stack-change'],
          [data-phone-meta='2'] [data-slot='table-cell-stack-change'],
          [data-phone-meta='1'] [data-slot='table-tags']
        )
      ) {
      grid-template-columns:
        auto minmax(0, max-content) minmax(calc(var(--basalt-space) * ${floor}), 1fr)
        fit-content(calc(var(--basalt-space) * 44)) auto;
    }`

/** The list row (`cards`), under `CARDS_HEAD`. */
const cardsRules = (
  below: Below,
): string => `    [data-slot='table-root'][data-below='${below}'][data-phone='cards'] [data-slot='table-row'] {
      display: grid;
      grid-template-columns:
        auto minmax(0, max-content) minmax(0, 1fr)
        fit-content(calc(var(--basalt-space) * 44)) auto;
      align-items: center;
      padding: calc(var(--basalt-space) * 3)
        var(--basalt-table-row-inset, calc(var(--basalt-space) * 4));
      height: auto !important;
      /* stylelint-disable-next-line declaration-property-value-allowed-list -- a line drawn as an inset shadow takes no layout, and no shadow token is inset */
      box-shadow: inset 0 -1px 0 var(--basalt-hairline);
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-row']:not([data-group]) {
      min-height: calc(var(--basalt-space) * 14);
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='cards'] [data-footer-pick] {
      min-width: calc(var(--basalt-space) * 11) !important;
      min-height: calc(var(--basalt-space) * 11) !important;
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-row']:not([data-group])
      [data-slot='table-cell'][data-place]:not(
        [data-place='title'],
        [data-phone-value],
        [data-place='kebab'],
        [data-phone-meta]
      ) {
      display: none;
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-row']:not([data-group])
      [data-slot='table-cell']:is([data-place='title'], [data-phone-meta]) {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap !important;
    }
    /* the Details door's 44 px target (base.css \`::after\`) reaches 8 px past its 28 px button, and this cell clips at its
       padding box: the cell keeps that overhang inside it, so a tap there reaches the door */
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-row']:not([data-group])
      [data-slot='table-cell'][data-place='title']:has([data-slot='table-expand']) {
      padding-inline-end: calc(var(--basalt-space) * 2) !important;
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-row']:not([data-group])
      [data-slot='table-cell'][data-place='title'] {
      grid-column: 2 / span 2;
      grid-row: 1;
      font-weight: 500;
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-row']:not([data-group])
      [data-slot='table-cell'][data-phone-meta] {
      grid-row: 2;
      margin-top: calc(var(--basalt-space) * 0.5);
      color: var(--basalt-ink-muted);
      text-align: start !important;
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-row']:not([data-group])
      [data-slot='table-cell'][data-phone-meta='1'] {
      grid-column: 2;
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-row']:not([data-group])
      [data-slot='table-cell'][data-phone-meta='2'] {
      grid-column: 3;
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-body']
      [data-slot='table-row']:not([data-group])
      [data-slot='table-cell'][data-phone-meta='1']
      ~ [data-phone-meta='2']::before {
      content: '\\00b7';
      margin-inline: calc(var(--basalt-space) * 1.5);
    }
    /* a third value named for the line (\`card: 'meta'\`) takes a line of its own, and the marks beside
       the lines span it */
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-row']:not([data-group])
      [data-slot='table-cell'][data-phone-meta='3'] {
      grid-column: 2 / span 2;
      grid-row: 3;
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-row']:not([data-group]):has([data-phone-meta='3'])
      [data-slot='table-cell']:is([data-phone-value], [data-kind='actions'], [data-kind='tick']) {
      grid-row: 1 / span 3;
    }
${secondFloor(below, '', 32)}
    /* a meter or progress answer is wide: the second value reserves less, so the first keeps a width (Issue 12476) */
${secondFloor(below, `:has([data-phone-value]:is([data-kind='meter'], [data-kind='progress']))`, 16)}
    /* only a second value with a change, or one beside tags (which fold into +N), claims its width: a mark's minimum
       does not squeeze a status word (Issue 7815) */
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-row']:not([data-group]):has(
        [data-phone-meta='2'] [data-slot='table-cell-stack-change'],
        [data-phone-meta='1'] [data-slot='table-tags']
      ) {
      grid-template-columns:
        auto minmax(0, max-content) 1fr
        fit-content(calc(var(--basalt-space) * 44)) auto;
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-phone-meta='1']:has([data-slot='table-tags'])
      ~ [data-phone-meta='2'] {
      width: max-content;
      max-width: calc(var(--basalt-space) * 40);
    }
    /* a second value that carries a change keeps it whole beside a first that gives way; when both carry one
       there is no room for the pair on a line, so the second takes a line of its own (Issue 7635) */
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-row']:not([data-group])
      [data-slot='table-cell'][data-phone-meta='2']:has([data-slot='table-cell-stack-change']) {
      min-width: max-content;
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-row']:not([data-group])
      [data-slot='table-cell'][data-phone-meta='2']
      [data-slot='table-cell-stack']:has([data-slot='table-cell-stack-change']) {
      max-width: calc(var(--basalt-space) * 60) !important;
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-row']:not([data-group]):has(
        [data-phone-meta='1'] [data-slot='table-cell-stack-change']
      ):has([data-phone-meta='2'] [data-slot='table-cell-stack-change'])
      [data-slot='table-cell'][data-phone-meta='2'] {
      grid-column: 2 / span 2;
      grid-row: 3;
      min-width: 0;
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-body']
      [data-slot='table-row']:not([data-group]):has(
        [data-phone-meta='1'] [data-slot='table-cell-stack-change']
      ):has([data-phone-meta='2'] [data-slot='table-cell-stack-change'])
      [data-phone-meta='2']::before {
      content: none;
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-row']:not([data-group]):has(
        [data-phone-meta='1'] [data-slot='table-cell-stack-change']
      ):has([data-phone-meta='2'] [data-slot='table-cell-stack-change'])
      [data-slot='table-cell']:is([data-phone-value], [data-kind='actions'], [data-kind='tick']) {
      grid-row: 1 / span 3;
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-row']:not([data-group]):has(
        [data-phone-meta='1'] [data-slot='table-cell-stack-change']
      ):has([data-phone-meta='2'] [data-slot='table-cell-stack-change']):has([data-phone-meta='3'])
      [data-slot='table-cell'][data-phone-meta='3'] {
      grid-row: 4;
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-row']:not([data-group]):has(
        [data-phone-meta='1'] [data-slot='table-cell-stack-change']
      ):has([data-phone-meta='2'] [data-slot='table-cell-stack-change']):has([data-phone-meta='3'])
      [data-slot='table-cell']:is([data-phone-value], [data-kind='actions'], [data-kind='tick']) {
      grid-row: 1 / span 4;
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-row']:not([data-group])
      [data-slot='table-cell'][data-phone-value] {
      grid-column: 4;
      grid-row: 1 / span 2;
      justify-self: end;
      min-width: auto;
      margin-inline-start: calc(var(--basalt-space) * 3);
      white-space: nowrap !important;
      text-align: end !important;
    }
    /* a date with its time reads whole on the meta line: the value moves up to the title's line (Issue 11946) */
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-row']:not([data-group]):has([data-phone-meta='2'] time[data-with-time])
      [data-slot='table-cell'][data-phone-meta='2'] {
      grid-column: 3 / span 2;
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-row']:not([data-group]):has([data-phone-meta='2'] time[data-with-time])
      [data-slot='table-cell'][data-phone-value] {
      grid-row: 1;
    }
    /* the title keeps the name whole: a sub with under 8ch left takes a second line, which is clipped */
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-row']:not([data-group])
      [data-place='title']
      [data-slot='table-entity']:not([data-stacked]) {
      flex-wrap: wrap;
      height: 1lh;
      overflow: hidden;
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-row']:not([data-group])
      [data-place='title']
      [data-slot='table-entity']:not([data-stacked])
      [data-slot='table-entity-head'] {
      max-width: 100%;
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-row']:not([data-group])
      [data-place='title']
      [data-slot='table-entity']:not([data-stacked])[data-lead]
      [data-slot='table-entity-head'] {
      max-width: calc(100% - var(--basalt-space) * 6);
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-row']:not([data-group])
      [data-place='title']
      [data-slot='table-entity']:not([data-stacked])
      [data-slot='table-entity-sub'] {
      flex: 1 1 8ch !important;
    }
    /* a meta line is one line: a figure keeps its change and drops its second line's words */
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-row']:not([data-group])
      [data-phone-meta]
      [data-slot='table-cell-stack'] {
      display: inline-flex !important;
      align-items: center;
      gap: calc(var(--basalt-space) * 1.5);
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-row']:not([data-group])
      [data-phone-meta]
      [data-slot='table-cell-stack-sub'] {
      display: none !important;
    }
    /* a status word on a meta line truncates inside its cell: as an inline box beside the separator dot it
       would be replaced whole by the ellipsis (Issue 12476) */
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-row']:not([data-group])
      [data-slot='table-cell'][data-kind='status'][data-phone-meta]:has(
        > :is([data-slot='status'], [data-slot='table-status'], [data-slot='table-category'])
      ) {
      display: flex;
      align-items: baseline;
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-row']:not([data-group])
      [data-slot='table-cell'][data-kind='status'][data-phone-meta]
      > :is([data-slot='status'], [data-slot='table-status'], [data-slot='table-category']) {
      min-width: 0;
    }
    /* an icon status holds its word in a span of its own; only the card's meta line cuts it */
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-phone-meta]
      [data-slot='table-status']
      > span {
      overflow: hidden;
      text-overflow: ellipsis;
    }
    /* a mark on a meta line (spark, meter, progress) sits on the separator dot's line, with width to draw in */
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-row']:not([data-group])
      [data-slot='table-cell']:is(
        [data-kind='spark'],
        [data-kind='meter'],
        [data-kind='progress']
      )[data-phone-meta] {
      display: flex;
      align-items: center;
      min-width: calc(var(--basalt-space) * 32);
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-row']:not([data-group])
      [data-slot='table-cell']:is(
        [data-kind='spark'],
        [data-kind='meter'],
        [data-kind='progress']
      )[data-phone-meta]
      > * {
      flex: 1;
      min-width: 0;
    }
    /* a sub that may wrap (c.entity subLines) leaves the title's one line */
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-sub-lines]
      [data-slot='table-entity-sub'] {
      white-space: normal;
    }
    /* a stacked entity already takes two lines, so its name wraps rather than cut */
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-row']:not([data-group])
      [data-slot='table-entity'][data-stacked]
      [data-slot='table-entity-name']:not([data-one-line]) {
      white-space: normal !important;
      overflow-wrap: break-word;
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-row']:not([data-group])
      [data-phone-meta]
      [data-slot='table-spark-reading']:is(:not([data-walks]), [data-beside]) {
      width: auto !important;
      max-width: 100%;
    }
    /* a walked reading floats over the mark like a tooltip: the mark keeps its width and the card its
       height (Issue 4062). With a figure beside, the figure stays and only the step floats */
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-row']:not([data-group])
      [data-slot='table-cell'][data-phone-meta]:has([data-walks]) {
      overflow: visible;
      position: relative;
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-row']:not([data-group])
      [data-phone-meta]
      :is(
        [data-slot='table-spark-reading'][data-walks]:not([data-beside]),
        [data-slot='table-spark-reading'][data-beside] > [data-slot='table-spark-step']
      ) {
      position: absolute;
      inset-block-end: 100%;
      inset-inline-end: 0;
      z-index: 1;
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-row']:not([data-group])
      [data-phone-meta]
      [data-slot='table-spark-step'] {
      display: inline-block;
      padding-inline: calc(var(--basalt-space) * 1.5);
      border-radius: var(--basalt-radius-ctrl);
      background: var(--basalt-raised);
      color: var(--basalt-ink);
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-row']:not([data-group])
      [data-phone-meta]
      [data-slot='table-spark-held'] {
      display: contents;
    }
    /* a meter in parts draws at a compact width (a plain meter is w-full), a lamp keeps its dot and says its word */
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-phone-value]
      [data-slot='table-meter-stack'] {
      width: calc(var(--basalt-space) * 28);
    }
    /* a long readout gives way: the value cell stops at its column's cap less its margin, the readout keeps what the
       bar and the gap leave (Issue 12486) */
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-phone-value]:is([data-kind='meter'], [data-kind='progress']) {
      max-width: calc(var(--basalt-space) * 41);
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='cards'] [data-phone-value] [data-readout] {
      min-width: min(var(--readout, 0px), 100% - var(--basalt-space) * 8) !important;
      flex-shrink: 1 !important;
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-phone-value]
      [data-slot='table-lamp-word'] {
      position: static !important;
      width: auto !important;
      height: auto !important;
      margin: 0 !important;
      overflow: visible !important;
      clip-path: none !important;
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-row']:not([data-group])
      [data-slot='table-cell'][data-kind='actions'] {
      grid-column: 5;
      grid-row: 1 / span 2;
      margin-inline-start: calc(var(--basalt-space) * 2);
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-row']:not([data-group])
      [data-slot='table-cell'][data-kind='tick'] {
      grid-column: 1;
      grid-row: 1 / span 2;
      margin-inline-end: calc(var(--basalt-space) * 3);
    }
    /* a mono entity with no answering value to share the row rides the title line's end */
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-row']:not([data-group], :has([data-phone-value]))
      [data-slot='table-cell'][data-phone-meta='1']:has(
        [data-slot='table-entity-name'][data-monospace]
      ) {
      grid-column: 4;
      grid-row: 1;
      justify-self: end;
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-row']:not(:has([data-phone-value]))
      [data-phone-meta='1']:has([data-slot='table-entity-name'][data-monospace])
      ~ [data-phone-meta='2']::before {
      content: none;
    }`

/** The bars of a loading list row. */
const skeletonRules = (
  below: Below,
): string => `    /* a loading row draws its bars where the loaded row draws its values: a percent width collapses a
       max-content track and a block bar drops under the separator dot */
    [data-slot='table-root'][data-below='${below}'][data-phone='cards']
      [data-slot='table-row'][data-skeleton]
      :is([data-phone-meta], [data-phone-value])
      [data-slot='skeleton'] {
      display: inline-block !important;
      width: calc(var(--basalt-space) * 16) !important;
      vertical-align: middle;
    }`

/** The sideways scroll (`scroll`) and the pins a phone lets go. */
const scrollRules = (
  below: Below,
): string => `    [data-slot='table-root'][data-below='${below}'][data-phone='scroll']
      :is([data-slot='table-scroller'], [data-slot='virtual-list']) {
      scroll-padding-inline: var(--basalt-table-scroll-pad-start, 0)
        var(--basalt-table-scroll-pad-end, 0);
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='scroll'] [data-slot='table'] {
      min-width: var(--basalt-table-min-scroll);
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='scroll']
      [data-slot='table']
      :is([data-pin], [data-kind='tick']) {
      position: sticky;
      z-index: 1;
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='scroll']
      [data-slot='table']
      [data-kind='tick'] {
      inset-inline-start: 0;
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='scroll']
      [data-slot='table']
      [data-pin='start'] {
      inset-inline-start: var(--basalt-table-pin-start, 0);
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='scroll']
      [data-slot='table']
      [data-pin='end'] {
      inset-inline-end: 0;
    }
    [data-slot='table-root'][data-below='${below}'][data-phone='scroll']
      [data-slot='table-head']:is([data-pin], [data-kind='tick']) {
      /* a pinned head cell stands over the sticky head cells beside it; !important because the
         head cell's own z-sticky utility sits in a later layer */
      z-index: calc(var(--basalt-z-sticky) + 1) !important;
    }
    /* a phone keeps only the identity column pinned: a reader's pins scroll with the rest */
    [data-slot='table-root'][data-below='${below}'][data-variant='grid']
      [data-slot='table']
      [data-pin='start']:not([data-identity]) {
      position: static;
    }`

/** `phone="columns"`: the identity, the card's value, its first meta and the actions as a table. */
const columnsRules = (
  below: Below,
): string => `    [data-below='${below}'][data-phone='columns'] [data-phone-drop] {
      display: none;
    }
    [data-below='${below}'][data-phone='columns'] [data-priority='3']:not([data-phone-drop]) {
      display: revert;
    }
    [data-below='${below}'][data-phone='columns'] [data-slot='table-expand'] {
      display: inline-flex;
    }
    [data-below='${below}'][data-phone='columns'] [data-slot='table'] {
      table-layout: auto !important;
    }
    [data-below='${below}'][data-phone='columns'] col {
      width: auto !important;
    }
    /* the head's controls and the cell gutters tighten, so the three columns' least widths sum to what the card holds */
    [data-below='${below}'][data-phone='columns']
      :is([data-slot='table-head'], [data-slot='table-cell']) {
      padding-inline: calc(var(--basalt-space) * 2) !important;
    }
    [data-below='${below}'][data-phone='columns'] [data-slot='table-head']
      [data-slot='button']:where(:not([data-name]), [data-name='button']) {
      inline-size: calc(var(--basalt-space) * 4);
      min-inline-size: 0;
    }
    [data-below='${below}'][data-phone='columns'] [data-identity],
    [data-below='${below}'][data-phone='columns'] [data-identity] *,
    [data-below='${below}'][data-phone='columns'] [data-slot='table-cell-stack-sub'],
    [data-below='${below}'][data-phone='columns'] :is(th, [data-kind='status']) * {
      white-space: normal !important;
    }${
      below === '480'
        ? '\n    /* a mono identity cell (id, date) never breaks; its sub line wraps */'
        : ''
    }
    [data-below='${below}'][data-phone='columns']
      [data-identity]
      :is(
        [data-monospace]:not([data-slot='table-entity-sub']),
        [data-one-line],
        [data-one-line] *
      ) {
      white-space: nowrap !important;
    }
    /* a one-line name asks no width of the auto layout, so its column takes what the others leave */
    [data-below='${below}'][data-phone='columns'] [data-identity]:has([data-one-line]) {
      width: 100%;
      max-width: 0;
    }`

/** `always` draws no scroll table, and its loading bars stand before the list row's rules. */
const cardTier = (below: Below): string =>
  [
    fieldsRules(below),
    monoIdRules(below),
    fieldsPlacement(below),
    '',
    CARDS_HEAD,
    ...(below === 'always'
      ? [skeletonRules(below), cardsRules(below)]
      : [cardsRules(below), skeletonRules(below), scrollRules(below)]),
  ].join('\n')

const container = (below: Below, rules: string): string =>
  `  @container table ${CONTAINER[below]} {\n${rules}\n  }`

const STEP_700 =
  "  /* a 700 step: priority 1+2 need more than 480 px and fit 700, under a 750 px cell's 718 px table (plan.ts reducedFromOf) */"

interface Region {
  /** The hand-written line the region starts after. */
  after: string
  /** The hand-written line the region ends before. */
  before: string
  css: string
}

const REGIONS: readonly Region[] = [
  {
    after: '  /* card and scroll */\n',
    before: '\n  /* the pager sits outside the scroller,',
    css: [
      container('480', cardTier('480')),
      container('800', cardTier('800')),
      STEP_700,
      container('700', cardTier('700')),
      container('always', cardTier('always')),
    ].join('\n'),
  },
  {
    after: 'so the table fits its card. */\n',
    before: '\n  /* an inline edit cell rests as its value:',
    css: (['480', '700', '800', 'always'] as const)
      .map((below) => container(below, columnsRules(below)))
      .join('\n'),
  },
]

/** The offset of a region's border line, which must stand in the sheet exactly once. */
function border(sheet: string, text: string): number {
  const at = sheet.indexOf(text)
  if (at === -1 || sheet.includes(text, at + 1))
    throw new Error(`gen-table-css: table.css must hold this line once: ${text.trim()}`)
  return at
}

function splice(sheet: string, { after, before, css }: Region): string {
  const from = border(sheet, after) + after.length
  const to = border(sheet, before)
  if (to < from) throw new Error(`gen-table-css: table.css has "${before.trim()}" too early`)
  return `${sheet.slice(0, from)}${css}\n${sheet.slice(to)}`
}

/** A selector wraps by the length of its `data-below` value, so the formatter lays the sheet out. */
function format(css: string): string {
  const run = Bun.spawnSync(
    [process.execPath, 'fmt', '--no-script', '--stdin-filepath=table.css'],
    {
      stdin: Buffer.from(css),
      cwd: resolve(import.meta.dirname, '..', '..', '..'),
    },
  )
  if (run.exitCode !== 0) throw new Error(`bun fmt failed on table.css: ${run.stderr.toString()}`)
  return run.stdout.toString()
}

/** The sheet with both regions written from their templates. */
export const withTiers = (sheet: string): string => format(REGIONS.reduce(splice, sheet))

/** What `gen-check` reports: nothing when the sheet is what the templates write. */
export function checkTableCss(sheet: string): string[] {
  if (withTiers(sheet) === sheet) return []
  return [
    'src/table/table.css is not what scripts/gen-table-css.ts writes: change the tier there, then run `bun packages/basalt-ui/scripts/gen-table-css.ts`',
  ]
}

if (import.meta.main) {
  writeFileSync(TABLE_SHEET, withTiers(readFileSync(TABLE_SHEET, 'utf8')))
  console.log('gen-table-css: src/table/table.css written')
}
