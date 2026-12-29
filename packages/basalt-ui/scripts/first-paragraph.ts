/**
 * The first paragraph of a summary: the text up to the first blank line outside a code fence, so a
 * fenced example that holds a blank line stays whole. gen-docs and gen-ui both cut their summaries here.
 */
export const firstParagraph = (text: string): string => {
  const kept: string[] = []
  let fenced = false
  for (const line of text.trim().split('\n')) {
    if (/^\s*(?:```|~~~)/.test(line)) fenced = !fenced
    if (!fenced && line.trim() === '') break
    kept.push(line)
  }
  return kept.join('\n').trim()
}
