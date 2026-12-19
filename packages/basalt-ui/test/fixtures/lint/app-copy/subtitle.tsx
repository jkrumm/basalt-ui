// Blocks: a `// @valid` or `// @invalid` header starts one (see structure-rest/color-literal.tsx).
// Every invalid block reports `subtitle` once unless `// @errors` says otherwise.

// @invalid
export const a = <Card subtitle="Median over the last thirty days" />

// @invalid
export const a = <Card caption="Median over the last thirty days" />

// @invalid
export const a = <Card subtitle={`${n} PRs merged in the last week`} />

// @invalid
export const a = <Card subtitle={t`Median over the last thirty days`} />

// @invalid
export const a = { subtitle: 'Median over the last thirty days' }

// @invalid
export const a = { caption: 'Median over the last thirty days' }

// @invalid
// @errors subtitle,subtitle
export const a = (
  <>
    <Card subtitle="Median over the last thirty days" />
    <Card subtitle="Last 30 days" />
    <Card caption="First reply, by the on-call engineer on duty" />
  </>
)

// @valid
// A dash or a middle dot between words is no word.
export const a = <Card subtitle="Revenue – last 7 days · UTC" />

// @valid
export const a = <Card subtitle="Last 30 days" />

// @valid
export const a = <Card caption="First reply, 7 days" />

// @valid
export const a = <Card subtitle={`${n} merged ${unit}`} />

// @valid
export const a = <Card subtitle={period} />

// @valid
export const a = { subtitle: 'Last 30 days' }

// @valid
export const a = { title: 'Last 30 days of merged pull requests' }

// @valid
// @filename src/card.test.tsx
export const a = <Card subtitle="Median over the last thirty days" />
