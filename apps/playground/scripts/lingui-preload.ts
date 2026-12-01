/** Registers `lingui-bun.ts` for `bun test` (the root `bunfig.toml`). */
import { plugin } from 'bun'
import { linguiPlugin } from './lingui-bun'

plugin(linguiPlugin)
