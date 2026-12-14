// Blocks: a `// @valid` or `// @invalid` header starts one (see structure-rest/color-literal.tsx).
// Every invalid block reports `copy` once unless `// @errors` says otherwise.

// @invalid
// @filename src/words.ts
export const A = { text: 'Your card sits under your thumb' }

// @invalid
// @filename src/words.ts
export const A = 'Not a toolkit. A guardrail.'

// @invalid
// @filename src/words.ts
export const A = ['Lint names the fix. Not a style guide. A gate.']

// @invalid
// @filename src/strings.ts
export const A = 'A seamless way to vote'

// @invalid
// @filename src/strings.landing.en.ts
export const A = `Welcome to ${name}`

// @invalid
// @filename src/untranslated.ts
export const ACTION = { more: 'Learn more', help: 'Click here' }
// @errors copy, copy

// @invalid
// @filename src/lib/site.ts
export const A = 'Every metric at a glance, in today’s world'

// @invalid
// @filename src/words.ts
export const HERO = { title: 'Powerful votes' }

// @valid
// @filename src/words.ts
export const A = ['The UI framework for agents', 'Votes stay private until the reveal']

// A link target, a module and a property name are no words.
// @valid
// @filename src/words.ts
import { seamless } from './modern'
export const A = { href: '/unlock', docs: 'https://example.com/modern', 'learn more': seamless }

// @valid
// @filename src/strings.landing.de.ts
export const A = 'Seamless'

// @valid
// @filename src/lib/data.ts
export const A = 'Welcome to the modern, seamless web'
