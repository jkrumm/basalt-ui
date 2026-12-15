/** The headless shell of the repo's own playwright-core, so the contenders drive the same Chrome as today. */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

const require = createRequire(join(import.meta.dirname, '../../../../package.json'))
const core = dirname(require.resolve('playwright-core/package.json'))
const { browsers } = JSON.parse(readFileSync(join(core, 'browsers.json'), 'utf8')) as {
  browsers: { name: string; revision: string }[]
}
const revision = browsers.find((b) => b.name === 'chromium-headless-shell')!.revision
const cache =
  process.env['PLAYWRIGHT_BROWSERS_PATH'] ??
  join(homedir(), process.platform === 'darwin' ? 'Library/Caches' : '.cache', 'ms-playwright')

export const executablePath = join(
  cache,
  `chromium_headless_shell-${revision}`,
  process.platform === 'darwin'
    ? `chrome-headless-shell-mac-${process.arch === 'arm64' ? 'arm64' : 'x64'}`
    : 'chrome-headless-shell-linux64',
  'chrome-headless-shell',
)
