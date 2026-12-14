// Blocks: a `// @valid` or `// @invalid` header starts one (see structure-rest/color-literal.tsx).
// Every invalid block reports `heading` once unless `// @errors` says otherwise.

// @invalid
// @filename src/words.ts
export const TEAM = { title: 'What a team asks before it lets an agent use basalt' }

// @invalid
// @filename src/words.ts
export const HERO = { title: 'Dashboards, docs and content sites in one look.' }

// @invalid
// @filename src/lib/site.ts
export const HERO = { title: ['Your agent writes the page.', 'Basalt keeps it professional.'] }

// @invalid
// @filename src/strings.en.ts
export const HERO = { heading: 'Votes stay hidden.' }

// @invalid
// @filename src/words.ts
export const A = { headline: 'Private votes; public results' }

// @invalid
// @filename src/words.ts
export const A = { heading: 'Private votes — public results' }

// @invalid
// @filename src/words.ts
export const A = { heading: 'A guardrail, not a toolkit' }

// @invalid
// @filename src/words.ts
export const A = { heading: 'Private votes. Public results' }

// @invalid
// @filename src/words.ts
export const A = { heading: 'Nobody sees your vote' }

// @invalid
// @filename src/words.ts
export const A = { heading: 'Not even the host peeks' }

// @invalid
// @filename src/words.ts
export const A = { sections: [{ 'title': `${count} rules that each name their own fix` }] }

// A template hole counts as one word, and a dash-free `&` as none.
// @invalid
// @filename src/words.ts
export const A = { title: `Tables in ${count} layouts with phone mode` }

// @valid
// @filename src/words.ts
export const A = [{ title: `Tables in ${count} layouts & more` }, { title: 'Votes & reveals for your team' }]

// @valid
// @filename src/words.ts
export const A = [{ title: 'Mobile ready' }, { heading: 'Private votes' }]

// @valid
// @filename src/words.ts
export const A = { title: 'The UI framework for agents', headline: `Version ${version}` }

// @valid
// @filename src/words.ts
export const HEAD = { title: 'Basalt UI: your agent writes the page, basalt keeps it professional' }

// @valid
// @filename src/words.ts
export const META = { about: { title: 'About the project, the team and the licence it ships under' } }

// @valid
// @filename src/words.ts
export const A = { text: 'A long sentence of body text is no heading, however many words it has.' }

// A translation is not read.
// @valid
// @filename src/strings.landing.de.ts
export const A = { title: 'What a team asks before it lets an agent use basalt' }

// Only a words module is read.
// @valid
// @filename src/lib/data.ts
export const A = { title: 'What a team asks before it lets an agent use basalt' }

// @valid
// @filename src/strings.test.ts
export const A = { title: 'What a team asks before it lets an agent use basalt' }
