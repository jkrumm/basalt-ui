/* The fence-info shorthands people actually type, resolved to their canonical grammar. */
const LANG_ALIASES: Record<string, string> = {
  ts: 'typescript',
  mts: 'typescript',
  cts: 'typescript',
  js: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  py: 'python',
  yml: 'yaml',
  md: 'markdown',
  shell: 'bash',
  shellscript: 'bash',
  docker: 'dockerfile',
}

/** The grammar key a fence's language (or a declared one) names. */
export function normalizeLang(lang: string): string {
  const lowered = lang.toLowerCase()
  return Object.hasOwn(LANG_ALIASES, lowered) ? (LANG_ALIASES[lowered] as string) : lowered
}
