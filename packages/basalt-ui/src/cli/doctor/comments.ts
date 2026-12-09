/**
 * The comments of a source file, blanked: markup inside one is no markup. A leaf, so a script can import it.
 */
// A `//` after a colon is a URL's, not a comment's.
export const COMMENT = /\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|(?<!:)\/\/[^\n]*/g

/** The same text with every comment replaced by spaces, newlines kept. */
export const withoutComments = (text: string): string =>
  text.replace(COMMENT, (comment) => comment.replace(/[^\n]/g, ' '))
