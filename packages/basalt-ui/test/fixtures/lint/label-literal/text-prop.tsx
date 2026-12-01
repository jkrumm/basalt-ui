// @invalid
export const A = () => <EmptyState cause={'No runs yet.'} />
// @invalid
export const A = () => <Card title={'Revenue'} />
// @invalid
export const A = ({ n }) => <Card subtitle={`${n} open orders`} />
// @invalid
export const A = ({ busy }) => <Button aria-label={busy ? 'Saving' : label} />
// @invalid
export const A = ({ name }) => <Input placeholder={name ?? 'Search runs'} />
// @invalid
export const A = () => <Confirm confirmLabel="Delete" />
// @valid
export const A = ({ n, t }) => <Card title={t`Revenue`} subtitle={i18n._('open', { n })} />
// @valid
export const A = ({ a, b }) => <Card title={`${a} · ${b}`} description={'—'} />
// @valid
export const A = () => <Card title="Revenue" />
// @valid
export const A = () => <Card tone={'good'} variant={`ghost`} className={cn('flex')} />
// @valid
export const A = () => <Trans><Card title={'Revenue'} /></Trans>
// @valid
// @filename src/a.test.tsx
export const A = () => <Card title={'Revenue'} />
