/**
 * The one line a shot round leaves in the page plan, written by `shot detect --verdict`. The round's
 * out dir is gitignored, so this line is what a later reader of the repo still finds.
 */
import { readFileSync, writeFileSync } from 'node:fs'

const HEADING = '## Shot rounds'

export type RoundVerdict = {
  /** ISO time of the detect run; the line keeps its date. */
  at: string
  outName: string
  detect: { score: number | null; counts: { P0: number; P1: number } }
  /** The reviewer's `last.json`; absent when no reviewer ran. Its score is absent when it wrote findings only. */
  reviewer?: { score?: number | undefined; counts: { P1: number }; degraded: boolean } | undefined
}

export function verdictLine({ at, outName, detect, reviewer }: RoundVerdict): string {
  const measured = `detect ${detect.score ?? 'none'} (P0 ${detect.counts.P0}, P1 ${detect.counts.P1})`
  const reviewed = reviewer
    ? `reviewer ${reviewer.degraded ? 'inline ' : ''}${reviewer.score ?? 'findings'} (P1 ${reviewer.counts.P1})`
    : 'reviewer not run'
  return `- ${at.slice(0, 10)} ${outName}: ${measured}; ${reviewed}`
}

const isRoundOf = (line: string, outName: string): boolean =>
  /^- \d{4}-\d{2}-\d{2} /.test(line) && line.slice('- 0000-00-00 '.length).startsWith(`${outName}:`)

/** `text` with the round's line in its `## Shot rounds` section; every other byte stays. */
function withVerdict(text: string, line: string, outName: string): string {
  const eol = text.includes('\r\n') ? '\r\n' : '\n'
  const lines = text.split(/(?<=\n)/)
  const bare = lines.map((l) => l.replace(/\r?\n$/, ''))
  const start = bare.findIndex((l) => l.trimEnd() === HEADING)
  if (start === -1) {
    const gap = text === '' || text.endsWith(eol + eol) ? '' : text.endsWith('\n') ? eol : eol + eol
    return `${text}${gap}${HEADING}${eol}${eol}${line}${eol}`
  }
  const next = bare.findIndex((l, i) => i > start && /^##? /.test(l))
  const end = next === -1 ? bare.length : next
  const same = bare.findIndex((l, i) => i > start && i < end && isRoundOf(l, outName))
  if (same !== -1) {
    lines[same] = line + (lines[same] ?? '').slice((bare[same] ?? '').length)
    return lines.join('')
  }
  let last = end - 1
  while (last > start && (bare[last] ?? '').trim() === '') last -= 1
  // An empty section keeps one blank line between its heading and the first round.
  const blankAfterHeading = last === start && start + 1 < end
  const at = blankAfterHeading ? start + 2 : last + 1
  const before = lines.slice(0, at).join('')
  const lead =
    (before.endsWith('\n') ? '' : eol) + (last === start && !blankAfterHeading ? eol : '')
  const trail = at === next ? eol + eol : eol
  return before + lead + line + trail + lines.slice(at).join('')
}

/** Writes the line into the page plan, which must exist: a mistyped path creates no file. */
export function writeVerdict(file: string, line: string, outName: string): void {
  writeFileSync(file, withVerdict(readFileSync(file, 'utf8'), line, outName))
}
