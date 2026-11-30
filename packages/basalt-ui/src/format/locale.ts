/** The locale every formatter, parser and sort reads when nothing names one. Never the runtime's: a
 * server and a browser would print different text (a hydration mismatch). */
export const DEFAULT_LOCALE = 'en'
