// Blocks: a `// @valid` or `// @invalid` header starts one (see structure-rest/color-literal.tsx).
// Every invalid block reports `tooltip` once unless `// @errors` says otherwise.

// @invalid
export const a = <Metric tooltip="Share of pull requests merged without a change request after review" />

// @invalid
export const a = <Metric tooltip={`${n} pull requests merged without any change request after review`} />

// @invalid
export const a = <Metric tooltip={t`Share of pull requests merged without a change request after review`} />

// @invalid
export const a = { tooltip: 'Share of pull requests merged without a change request after review' }

// @valid
export const a = <Metric tooltip="Pull requests merged without a change request" />

// @valid
export const a = <Metric tooltip="Share of PRs merged without changes" />

// @valid
export const a = <Metric tooltip={`${n} PRs merged without changes`} />

// @valid
export const a = <Metric tooltip={explain(n)} />

// @valid
export const a = { tooltip: 'Merged without changes' }

// @valid
export const a = <Metric help="Share of pull requests merged without a change request after review" />

// @valid
// @filename src/metric.test.tsx
export const a = <Metric tooltip="Share of pull requests merged without a change request after review" />
