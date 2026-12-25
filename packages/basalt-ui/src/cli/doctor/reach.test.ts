/**
 * The findings a healthy-looking install can still miss: an app AGENTS.md the repo root never links
 * (check 6), a Series table out of step with the series file (check 11) and a doc that names another
 * basalt-ui version as the current one (a notice).
 */
import { afterEach, describe, expect, it } from 'bun:test'
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

import { packageRoot, readFrameworkVersion } from '../project'
import { cleanupTrees, commitTree, editManifest, HEALTHY, makeTree, runCheck } from './fixture.test'
import { buildContext } from './index'
import { versionNotices } from './versions'

const outer: string[] = []
afterEach(() => {
  cleanupTrees()
  for (const dir of outer.splice(0)) rmSync(dir, { recursive: true, force: true })
})

const put = (dir: string, rel: string, content: string): void => {
  mkdirSync(dirname(resolve(dir, rel)), { recursive: true })
  writeFileSync(resolve(dir, rel), content)
}

/** A repo whose `apps/web` is a healthy install: the repo root and the app. */
function monorepo(): { repo: string; app: string } {
  const repo = mkdtempSync(join(tmpdir(), 'basalt-repo-'))
  outer.push(repo)
  const app = join(repo, 'apps/web')
  cpSync(makeTree('app'), app, { recursive: true })
  rmSync(join(app, '.git'), { recursive: true, force: true })
  mkdirSync(join(repo, '.git'))
  return { repo, app }
}

describe('check 6: the repo root links the app', () => {
  it('fails until the root AGENTS.md names the app AGENTS.md and DESIGN.md', async () => {
    const { repo, app } = monorepo()
    const bare = await runCheck(app, 6)
    expect(bare.status).toBe('fail')
    expect(bare.detail).toContain('AGENTS.md is missing')

    put(repo, 'AGENTS.md', 'The app lives in apps/web; its build is apps/web/dist.\n')
    const unlinked = await runCheck(app, 6)
    expect(unlinked.status).toBe('fail')
    expect(unlinked.detail).toContain('[apps/web/AGENTS.md](apps/web/AGENTS.md)')
    expect(unlinked.detail).toContain('[apps/web/DESIGN.md](apps/web/DESIGN.md)')

    put(repo, 'AGENTS.md', 'Read [the app](./apps/web/AGENTS.md) and `apps/web/DESIGN.md`.\n')
    expect((await runCheck(app, 6)).status).toBe('pass')
  })

  it('holds a root install whose block and record sit in an app directory', async () => {
    const dir = makeTree('app')
    editManifest(dir, (m) => void (m.design = 'apps/web/DESIGN.md'))
    put(dir, 'apps/web/DESIGN.md', '# Design\n')
    put(dir, 'AGENTS.md', '# Repo\n')
    expect((await runCheck(dir, 6)).detail).toContain('does not link apps/web/DESIGN.md')
  })
})

const TOKENS = `export default {
  series: {
    insights: { rounds: { light: '#2871c7', dark: '#5190f7' }, wins: { light: '#1f7a63', dark: '#4cc3a3' } },
  },
} as const
`

const design = (...rows: string[]): string =>
  `# Design\n\n## Series\n\n| Series | Key | Why it earned a hue |\n| --- | --- | --- |\n${rows.join('\n')}\n\n## Deviations\n\n- _none yet_\n`

/** Check 11's Series findings for a tree whose Series table holds `rows`. */
async function series(tokens: string, ...rows: string[]): Promise<string> {
  const dir = makeTree('app', { 'src/basalt.tokens.ts': tokens, 'DESIGN.md': design(...rows) })
  editManifest(dir, (m) => void (m.extra = 'src/basalt.tokens.ts'))
  commitTree(dir)
  const { detail } = await runCheck(dir, 11)
  return detail
    .split('; ')
    .filter((line) => /Series|lists|list `/.test(line))
    .join('; ')
}

const OK = /lists the series$/

describe('check 11: the Series table follows the series file', () => {
  it('fails on a key with no row', async () => {
    const found = await series(TOKENS, '| _none yet_ | | |')
    expect(found).toContain('does not list `insights.rounds`, `insights.wins`')
    expect(await series(TOKENS, '| insights | rounds | the line |')).toContain(
      'does not list `insights.wins`',
    )
  })

  it('fails on a row whose key is gone', async () => {
    const found = await series(TOKENS, '| insights | `rounds`, `wins`, `lost` | the panel |')
    expect(found).toContain('lists `lost`, which src/basalt.tokens.ts does not define')
    expect(await series('export default { series: {} }\n', '| old | gone.key | x |')).toContain(
      'lists `gone.key`',
    )
  })

  it.each([
    [['| insights | rounds | a |', '| insights | wins | b |']],
    [['| Rounds | `insights.rounds` | a |', '| Wins | `series.insights.wins` | b |']],
    [['| Insights | `insights.*` | the panel |']],
    [['| the panel | rounds, wins | a |']],
  ])('accepts %j', async (rows) => {
    expect(await series(TOKENS, ...rows)).toMatch(OK)
  })

  it('reads each table under its own header', async () => {
    const second = '\n| Series | Key | Why |\n| --- | --- | --- |\n| insights | wins | b |'
    expect(await series(TOKENS, '| insights | rounds | a |', second)).toMatch(OK)
  })

  it('reads a run of numbered keys', async () => {
    const slots = `export default { series: { slot: { ${[1, 2, 3].map((n) => `s${n}: { light: '#111111', dark: '#eeeeee' }`).join(', ')} } } }\n`
    expect(await series(slots, '| Slots 1 to 3 | `s1` to `s3` | parts of a total |')).toMatch(OK)
    expect(await series(slots, '| Slots | `s1`…`s2` | parts |')).toContain(
      'does not list `slot.s3`',
    )
  })

  it('names a missing Series section', async () => {
    const dir = makeTree('app', { 'src/basalt.tokens.ts': TOKENS })
    editManifest(dir, (m) => void (m.extra = 'src/basalt.tokens.ts'))
    commitTree(dir)
    expect((await runCheck(dir, 11)).detail).toContain('has no "## Series" table')
  })
})

describe('version notices', () => {
  const installed = readFrameworkVersion(packageRoot())

  it('warns on a sentence about the current setup, in docs and AGENTS.md of repo and app', () => {
    const { repo, app } = monorepo()
    put(repo, 'docs/hub.md', 'a PWA on basalt-ui 1.1.0 (exact pin from npm)\n')
    put(repo, 'docs/plan.yaml', 'what: "New: apps/web (React 19, basalt-ui 1.2.0 from npm)"\n')
    put(app, 'AGENTS.md', 'This app uses `basalt-ui` 1.3.0.\n')
    const notices = versionNotices(buildContext(app, HEALTHY))
    expect(notices.map((n) => n.split(' names ')[0])).toEqual([
      'apps/web/AGENTS.md:1',
      'docs/hub.md:1',
      'docs/plan.yaml:1',
    ])
    expect(notices[1]).toContain(`basalt-ui 1.1.0 as the current setup, ${installed} is installed`)
  })

  it('is quiet on history and on the installed version', () => {
    const { repo, app } = monorepo()
    put(
      repo,
      'docs/history.md',
      [
        'Resolved in basalt-ui 1.1.0.',
        'basalt-ui 1.0.0 was not published; npm serves 1.0.0 since then.',
        'What building the app found in basalt-ui 1.0.0, one signal each.',
        'It was on basalt-ui 1.0.0 before the cutover.',
        'Upgraded from basalt-ui 1.0.0.',
        `The app is on basalt-ui ${installed}.`,
        `The app is on basalt-ui ${installed.split('.').slice(0, 2).join('.')}.`,
      ].join('\n'),
    )
    put(repo, 'docs/CHANGELOG.md', 'on basalt-ui 1.0.0\n')
    expect(versionNotices(buildContext(app, HEALTHY))).toEqual([])
  })
})
