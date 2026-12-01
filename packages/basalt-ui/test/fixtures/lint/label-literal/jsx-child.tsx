// @invalid
export const A = ({ on }) => <p>{on ? 'Online' : offline}</p>
// @invalid
export const A = ({ note }) => <p>{note ?? 'No note'}</p>
// @invalid
export const A = ({ n }) => <p>{n > 0 && `${n} failed`}</p>
// @invalid
export const A = ({ n }) => <>{n + ' runs'}</>
// @valid
export const A = ({ on }) => <p>{on ? t`Online` : t`Offline`}</p>
// @valid
export const A = ({ on, a, b }) => <p>{on ? '—' : `${a} / ${b}`}</p>
// @valid
export const A = ({ tone }) => <p className={tone === 'good' ? 'text-good' : 'text-bad'}>{tone === 'good' && icon}</p>
// @valid
export const A = ({ on }) => <Trans>{on ? 'Online' : 'Offline'}</Trans>
