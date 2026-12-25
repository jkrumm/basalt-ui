// Blocks: a `// @valid` or `// @invalid` header starts one (see color-literal.tsx).

// @invalid
const border = '1px solid #000'

// @invalid
const stops = 'linear-gradient(#000, #111)'

// @invalid
const angled = 'repeating-conic-gradient(from 45deg, var(--basalt-accent) 0 10%, #1110 0 20%)'

// @invalid
const mixed = 'color-mix(in oklch, var(--basalt-accent) 50%, #000)'

// @invalid
const shadow = { boxShadow: 'inset 0 1px 2px #0008' }

// @invalid
const filter = 'drop-shadow(0 0 0.5rem #333)'

// @invalid
const edge = `${width}px dashed #222`

// @invalid
const flipped = '#000 solid 1px'

// @invalid
const signed = { boxShadow: '0 -2px 4px #000' }

// @invalid
const leadingDot = 'drop-shadow(0 0 .5rem #333)'

// @invalid
const sheet = 'border: 1px solid #000;'

// @invalid
const svg = <rect style={{ outline: '2px dotted #999' }} />

// @invalid
const widthSlot = `${width} solid #000`

// @invalid
const widthVar = 'var(--w) solid #000'

// @invalid
const widthWord = 'thin solid #000'

// @invalid
const widthCalc = 'calc(1px + 2px) solid #000'

// @invalid
const styleFirst = '#000 solid clamp(1px, calc(var(--w) * 2), 3px)'

// @valid
const issue = 'Fixes #123 in the changelog'
const several = 'Closes #123, #1042 and #4567'
const doubleSubmit = 'Fixes #123 double submit'
const doubleBooked = 'Order #1234 double booked'
const gapAfter = 'Fixes #123 4px gap'

// @valid
// A length or a border word elsewhere in a sentence names no color.
const prose = 'Fixes the 12px gap in #123'
const word = 'A solid fix for #123 (dashed lines, 2px each)'
const call = 'linear-gradient(red, blue) breaks in #123'

// @valid
const paint = '1px solid var(--basalt-line)'
const link = 'url(#123) 1px solid'

// @valid
// Reported by color-literal already: a whole hex, a hex with a letter, a six-digit one.
const whole = '#000'
const lettered = '1px solid #ddd'
const both = 'linear-gradient(#ffffff, #000)'

// @valid
// @filename src/basalt.tokens.ts
export default { border: '1px solid #000' }
