// Blocks: a `// @valid` or `// @invalid` header starts one (see structure-rest/color-literal.tsx).
// Every invalid block reports `unmarked-waiver` once unless `// @errors` says otherwise.

// @invalid
// oxlint-disable-next-line basalt/primitive-bypass -- the markup is fixed by the vendor widget
const a = 1

// @invalid
// oxlint-disable-next-line basalt/primitive-bypass -- no basalt-ui gap, and then more words
const a = 1

// @invalid
// oxlint-disable-line basalt/color-literal -- a brand mark the logo file owns
const a = 1

// @invalid
// oxlint-disable-next-line basalt/raw-scroll, basalt/control-home -- a canvas owns its scroll
const a = 1

// @valid
// oxlint-disable-next-line basalt/primitive-bypass -- no bar title outside Page; upstream:4586
const a = 1

// @valid
// oxlint-disable-next-line basalt/primitive-bypass -- no bar title outside Page; upstream:issue_4586
const a = 1

// @valid
// oxlint-disable-next-line basalt/primitive-bypass -- a plain room until the shell replaces it; no basalt-ui gap
const a = 1

// @valid
// oxlint-disable-next-line jsx-a11y/x -- a plain reason on a rule that is not basalt's
const a = 1

// @valid
// oxlint-disable-next-line basalt/primitive-bypass -- filed upstream
const a = 1
