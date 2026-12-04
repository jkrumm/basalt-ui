// Blocks: see color-literal.tsx.

// @invalid
// oxlint-disable-next-line basalt/primitive-bypass -- no bar title outside Page; filed upstream
const a = 1

// @invalid
// oxlint-disable-next-line basalt/primitive-bypass -- basalt-ui's PageBar title ends in an ellipsis
const a = 1

// @invalid
/* eslint-disable-next-line no-console -- English-only words; basalt-ui issue_4457 */
const a = 1

// @valid
// oxlint-disable-next-line basalt/primitive-bypass -- filed upstream, upstream:4586
const a = 1

// @valid
// oxlint-disable-next-line basalt/primitive-bypass -- a plain room until the shell replaces it; no basalt-ui gap
const a = 1
