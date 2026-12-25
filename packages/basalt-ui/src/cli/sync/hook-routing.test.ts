/**
 * A fixture session per harness against the shipped shim: Claude Code runs `hook.mjs` itself, OpenCode
 * and Pi load their rendered plugin file beside it. The first UI edit yields one routing note, the
 * second none, and a tree with no install allows the edit and says the guard is off.
 */
import { afterEach, describe, expect, it } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'

import { HOOK_ADAPTERS } from '../harness'
import { packageRoot } from '../project'
import { renderAdapter } from './render'

const dirs: string[] = []
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true })
})

const CHART = "import { Lines } from 'basalt-ui/charts'\n"
const ROUTE = 'basalt hook: this is a basalt-ui'
const OFF = 'the basalt guard is off. Install the dependencies'
const SELLS = 'basalt hook: this path sells'
const PAGE = 'site/landing/index.astro'

/** An install with the shipped shim, a bin that finds nothing, and one edited file per kind. */
function install(
  roots: Record<string, string> = { src: 'app', site: 'site' },
  harnesses?: string[],
  marketing?: string[],
): string {
  const root = mkdtempSync(join(tmpdir(), 'basalt-route-'))
  dirs.push(root)
  const put = (path: string, text: string): void => {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), text)
  }
  put('.basalt/hook.mjs', readFileSync(join(packageRoot(), 'agent/templates/hook.mjs.tpl'), 'utf8'))
  put('.basalt/manifest.json', JSON.stringify({ roots, harnesses, marketing }))
  // The stub reads stdin as the bin does: one that exits first fails the shim's write with EPIPE.
  put('node_modules/.bin/basalt-ui', '#!/bin/sh\ncat >/dev/null\n')
  chmodSync(join(root, 'node_modules/.bin/basalt-ui'), 0o755)
  put('src/page.tsx', 'export const page = 1\n')
  put('src/chart.tsx', CHART)
  put('site/index.astro', '<h1 />\n')
  put('site/landing/index.astro', '<h1 />\n')
  put('site/landing-notes.astro', '<h1 />\n')
  put('scripts/tool.tsx', 'export {}\n')
  return root
}

/** What the model reads after one write of `file`; `session` keys the once-per-session notes. */
type Session = (file: string, session?: string) => Promise<string>

type Handler = (...args: unknown[]) => Promise<unknown>

async function plugin(root: string, harness: 'opencode' | 'pi'): Promise<Session> {
  const adapter = HOOK_ADAPTERS.find((a) => a.harness === harness)!
  const file = join(root, adapter.path.replace(/\.js$/, '.mjs'))
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, renderAdapter(packageRoot(), adapter)!)
  const handlers: Record<string, Handler> = {}
  const on = (name: string, handler: Handler): void => void (handlers[name] = handler)
  const loaded = ((await import(pathToFileURL(file).href)) as { default: unknown }).default
  if (harness === 'opencode') {
    await (loaded as { setup: (ctx: unknown) => Promise<void> }).setup({
      location: { directory: root },
      tool: { hook: on },
    })
    return async (path, session = 's1') => {
      const call = {
        tool: 'write',
        status: 'completed',
        sessionID: session,
        input: { path: join(root, path) },
        result: { content: [] as { text: string }[] },
      }
      await handlers['execute.after']!(call)
      return call.result.content.map((p) => p.text).join('\n')
    }
  }
  ;(loaded as (pi: unknown) => void)({ on })
  return async (path, session = 's1') => {
    const result = (await handlers['tool_result']!(
      { toolName: 'write', input: { path: join(root, path) }, content: [], isError: false },
      { cwd: root, sessionManager: { getSessionId: () => session } },
    )) as { content: { text: string }[] } | undefined
    return (result?.content ?? []).map((p) => p.text).join('\n')
  }
}

/** Claude Code: exit 0 reaches the model through `additionalContext` alone. */
const claude =
  (root: string): Session =>
  async (path, session = 's1') => {
    const run = spawnSync('node', [join(root, '.basalt/hook.mjs'), 'post-edit'], {
      input: JSON.stringify({
        cwd: root,
        session_id: session,
        tool_input: { file_path: join(root, path) },
      }),
      encoding: 'utf8',
    })
    expect(run.status).toBe(0)
    if (run.stdout === '') return ''
    const out = JSON.parse(run.stdout) as {
      hookSpecificOutput: { hookEventName: string; additionalContext: string }
    }
    expect(out.hookSpecificOutput.hookEventName).toBe('PostToolUse')
    return out.hookSpecificOutput.additionalContext
  }

const HARNESS: Record<string, (root: string) => Promise<Session> | Session> = {
  'Claude Code': claude,
  OpenCode: (root) => plugin(root, 'opencode'),
  Pi: (root) => plugin(root, 'pi'),
}

const count = (text: string, needle: string): number => text.split(needle).length - 1

describe('the reviewer is named only where a harness places one', () => {
  it('names the design reviewer for a Claude Code install', async () => {
    const note = await claude(install())('src/page.tsx')
    expect(note).toContain('basalt-design-reviewer')
  })

  it('names no reviewer for a Pi-only app or site install, which places no subagent', async () => {
    const app = await plugin(install({ src: 'app' }, ['pi']), 'pi')
    const appNote = await app('src/page.tsx')
    expect(appNote).toContain(ROUTE)
    expect(appNote).not.toContain('reviewer')
    const site = install({ site: 'site' }, ['pi'])
    const siteNote = await (await plugin(site, 'pi'))('site/index.astro')
    expect(siteNote).toContain('Load the basalt-site skill')
    expect(siteNote).not.toContain('reviewer')
  })
})

/** Claude Code's pre-edit run: the edit is refused on exit 2. */
const pre = (root: string, path: string, more: object = {}, session: string | undefined = 's1') =>
  spawnSync('node', [join(root, '.basalt/hook.mjs'), 'pre-edit'], {
    input: JSON.stringify({
      cwd: root,
      session_id: session,
      tool_input: { file_path: join(root, path), ...more },
    }),
    encoding: 'utf8',
  })

describe('the hint comes before the first edit', () => {
  it('refuses the first UI edit once with the hint, and no other file', async () => {
    const root = install()
    expect(pre(root, 'scripts/tool.tsx').status).toBe(0)
    expect(pre(root, 'src/util.ts').status).toBe(0)
    const first = pre(root, 'src/page.tsx')
    expect(first.status).toBe(2)
    expect(first.stderr).toContain('refused once')
    expect(first.stderr).toContain('basalt-design skill')
    const retry = pre(root, 'src/page.tsx')
    expect(retry.status).toBe(0)
    expect(retry.stdout + retry.stderr).toBe('')
    expect(await claude(root)('src/page.tsx')).toBe('')
  })

  it('reads the chart from the content of a file that does not exist yet', () => {
    const run = pre(install(), 'src/new.tsx', { content: CHART })
    expect(run.status).toBe(2)
    expect(run.stderr).toContain('load basalt-charts too')
  })

  it('refuses one edit a session and leaves a later note to post-edit', async () => {
    const root = install(undefined, undefined, ['site/landing'])
    expect(pre(root, 'src/page.tsx').status).toBe(2)
    expect(pre(root, PAGE).status).toBe(0)
    expect(await claude(root)(PAGE)).toContain(SELLS)
  })

  it('allows the edit with no install and leaves the hint to post-edit', async () => {
    const root = install()
    rmSync(join(root, 'node_modules'), { recursive: true })
    expect(pre(root, 'src/page.tsx').status).toBe(0)
    expect(await claude(root)('src/page.tsx')).toContain(ROUTE)
  })

  it('allows the edit with no session id', () => {
    expect(pre(install(), 'src/page.tsx', {}, '').status).toBe(0)
  })
})

for (const [name, open] of Object.entries(HARNESS)) {
  describe(`a ${name} session`, () => {
    it('routes the first UI edit once, and no later one', async () => {
      const edit = await open(install())
      expect(await edit('scripts/tool.tsx')).toBe('')
      const first = await edit('src/page.tsx')
      expect(count(first, ROUTE)).toBe(1)
      expect(first).toContain('basalt-design skill')
      expect(first).not.toContain('basalt-charts')
      expect(first).not.toContain('basalt-site')
      expect(await edit('src/chart.tsx')).toBe('')
      expect(count(await edit('src/page.tsx', 's2'), ROUTE)).toBe(1)
    })

    it('names charts for a chart file and the site skill for a site page', async () => {
      const edit = await open(install())
      expect(await edit('src/chart.tsx')).toContain('load basalt-charts too')
      const site = await edit('site/index.astro', 's2')
      expect(site).toContain('basalt-design skill')
      expect(site).toContain('load basalt-site too')
    })

    it('names the site skill alone on a site-only install, which places no other', async () => {
      const note = await (await open(install({ site: 'site' })))('site/index.astro')
      expect(note).toContain('Load the basalt-site skill')
      expect(note).not.toContain('basalt-design')
    })

    it('names the landing skill on a marketing path of a site-only install, and only there', async () => {
      const edit = await open(install({ site: 'site' }, undefined, ['./site/landing/']))
      const sells = await edit(PAGE)
      expect(count(sells, SELLS)).toBe(1)
      expect(sells).toContain('basalt-landing skill')
      expect(sells).toContain('the order is DESIGN.md, then')
      for (const [other, session] of [
        ['site/index.astro', 's2'],
        ['site/landing-notes.astro', 's3'],
      ] as const) {
        const note = await edit(other, session)
        expect(note).toContain('basalt-site skill')
        expect(note).not.toContain('basalt-landing')
      }
    })

    it('says the landing note once, also after another site page took the site note', async () => {
      const edit = await open(install({ site: 'site' }, undefined, [PAGE]))
      expect(count(await edit('site/index.astro'), ROUTE)).toBe(1)
      const later = await edit(PAGE)
      expect(count(later, SELLS)).toBe(1)
      expect(later).not.toContain(ROUTE)
      expect(await edit(PAGE)).toBe('')
    })

    it('keeps the design note on an app page of a mixed install and adds the landing note to a marketing one', async () => {
      const edit = await open(install(undefined, undefined, ['site/landing', 'src']))
      const app = await edit('src/page.tsx')
      expect(app).toContain('basalt-design skill')
      expect(app).not.toContain('basalt-landing')
      expect(count(await edit(PAGE, 's2'), SELLS)).toBe(1)
    })

    it('allows the edit with no install and says once that the guard is off', async () => {
      const root = install()
      rmSync(join(root, 'node_modules'), { recursive: true })
      const edit = await open(root)
      const first = await edit('src/page.tsx')
      expect(count(first, ROUTE)).toBe(1)
      expect(count(first, OFF)).toBe(1)
      expect(await edit('src/page.tsx')).toBe('')
    })

    it('says the guard is off when the manifest cannot be read, or lint does not run', async () => {
      const unread = install()
      writeFileSync(join(unread, '.basalt/manifest.json'), '{')
      expect(await (await open(unread))('src/page.tsx')).toContain('the manifest could not be read')
      const crashed = install()
      writeFileSync(
        join(crashed, 'node_modules/.bin/basalt-ui'),
        '#!/bin/sh\ncat >/dev/null\nexit 1\n',
      )
      expect(await (await open(crashed))('src/page.tsx')).toContain('basalt-ui lint did not run')
    })
  })
}
