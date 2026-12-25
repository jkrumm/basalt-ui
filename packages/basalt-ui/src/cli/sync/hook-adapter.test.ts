/**
 * The plugin files of the harnesses whose hooks are functions: each rendered as `sync` places it,
 * loaded by a stand-in host, beside a stand-in shim that records the event and answers as told.
 * What is proven is the frozen protocol and that only exit 2 ever stops an edit.
 */
import { afterEach, describe, expect, it } from 'bun:test'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'

import { HOOK_ADAPTERS } from '../harness'
import { packageRoot } from '../project'
import { renderAdapter } from './render'

const dirs: string[] = []
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true })
})

const SHIM = `import { appendFileSync, readFileSync } from 'node:fs'
const input = JSON.parse(readFileSync(0, 'utf8'))
appendFileSync(new URL('seen.jsonl', import.meta.url), JSON.stringify([process.argv[2], input]) + '\\n')
const answer = JSON.parse(readFileSync(new URL('answer.json', import.meta.url), 'utf8'))
process.stdout.write(answer.stdout)
process.stderr.write(answer.stderr)
process.exit(answer.status)
`

type Handler = (...args: unknown[]) => Promise<unknown>

/** An install holding one rendered plugin file and the stand-in shim, with the handlers it registers. */
async function load(harness: 'opencode' | 'pi') {
  const root = mkdtempSync(join(tmpdir(), 'basalt-adapter-'))
  dirs.push(root)
  const adapter = HOOK_ADAPTERS.find((a) => a.harness === harness)!
  // `.mjs` so a second load in this process is its own module, with nothing told yet.
  const file = join(root, adapter.path.replace(/\.js$/, '.mjs'))
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, renderAdapter(packageRoot(), adapter)!)
  mkdirSync(join(root, '.basalt'))
  const shim = join(root, '.basalt/hook.mjs')
  writeFileSync(shim, SHIM)
  const answer = (status: number, stderr = '', stdout = ''): void =>
    writeFileSync(join(root, '.basalt/answer.json'), JSON.stringify({ status, stderr, stdout }))
  answer(0)
  const seen = (): [string, Record<string, unknown>][] => {
    const log = join(root, '.basalt/seen.jsonl')
    if (!existsSync(log)) return []
    return readFileSync(log, 'utf8')
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line) as [string, Record<string, unknown>])
  }
  const handlers: Record<string, Handler> = {}
  const on = (name: string, handler: Handler): void => void (handlers[name] = handler)
  const loaded = (await import(pathToFileURL(file).href)) as { default: never }
  const plugin: unknown = loaded.default
  if (harness === 'opencode') {
    await (plugin as { setup: (ctx: unknown) => Promise<void> }).setup({
      location: { directory: root },
      tool: { hook: on },
    })
  } else (plugin as (pi: unknown) => void)({ on })
  return { root, shim, answer, seen, handlers }
}

describe('the OpenCode plugin', () => {
  const call = (tool: string, input: unknown) => ({
    tool,
    input,
    sessionID: 's1',
    status: 'completed',
    result: { content: [{ type: 'text', text: 'done' }] as { type: string; text: string }[] },
  })

  it('sends each file tool in the frozen shape and no other tool', async () => {
    const { root, seen, handlers } = await load('opencode')
    const before = handlers['execute.before']!
    await before(call('write', { path: 'a.ts', content: 'x' }))
    await before(call('edit', { path: 'a.ts', oldString: 'x', newString: 'y', replaceAll: true }))
    await before(call('patch', { patchText: '*** Begin Patch\n*** End Patch' }))
    await before(call('shell', { command: 'ls' }))
    const base = { cwd: root, session_id: 's1' }
    expect(seen()).toEqual([
      ['pre-edit', { ...base, tool_input: { file_path: 'a.ts', content: 'x' } }],
      [
        'pre-edit',
        {
          ...base,
          tool_input: { file_path: 'a.ts', old_string: 'x', new_string: 'y', replace_all: true },
        },
      ],
      ['pre-edit', { ...base, tool_input: { command: '*** Begin Patch\n*** End Patch' } }],
    ])
  })

  it('throws the denial on exit 2, and appends the findings after a write', async () => {
    const { answer, handlers } = await load('opencode')
    answer(2, 'basalt hook: denied. no.')
    await expect(handlers['execute.before']!(call('write', { path: 'a.ts' }))).rejects.toThrow(
      'denied',
    )
    const after = call('write', { path: 'a.ts' })
    await handlers['execute.after']!(after)
    expect(after.result.content.map((p) => p.text)).toEqual(['done', 'basalt hook: denied. no.'])
  })

  it('allows the edit when the shim fails, and tells the model once, after the pre-edit run', async () => {
    const { shim, handlers } = await load('opencode')
    rmSync(shim)
    const texts: string[] = []
    for (const _ of [1, 2]) {
      const write = call('write', { path: 'a.ts' })
      await handlers['execute.before']!(write)
      await handlers['execute.after']!(write)
      texts.push(...write.result.content.slice(1).map((p) => p.text))
    }
    expect(texts).toHaveLength(1)
    expect(texts[0]).toContain('the shim did not run (exit 1), so the edit is allowed')
  })

  it('passes on the context of an exit 0 and drops what is only on stderr', async () => {
    const { answer, handlers } = await load('opencode')
    const added = async (stderr: string, stdout = ''): Promise<string[]> => {
      answer(0, stderr, stdout)
      const write = call('write', { path: 'a.ts' })
      await handlers['execute.after']!(write)
      return write.result.content.slice(1).map((p) => p.text)
    }
    expect(await added('(node:1) ExperimentalWarning: x\n')).toEqual([])
    const context = JSON.stringify({ hookSpecificOutput: { additionalContext: 'load it' } })
    expect(await added('', context)).toEqual(['load it'])
  })

  it('tells each session once that the shim did not run', async () => {
    const { shim, handlers } = await load('opencode')
    rmSync(shim)
    const added = async (sessionID: string): Promise<number> => {
      const write = { ...call('write', { path: 'a.ts' }), sessionID }
      await handlers['execute.after']!(write)
      return write.result.content.length - 1
    }
    expect([await added('a'), await added('a'), await added('b')]).toEqual([1, 0, 1])
  })
})

describe('the Pi extension', () => {
  const ctx = (cwd: string) => ({ cwd, sessionManager: { getSessionId: () => 'p1' } })

  it('sends write and edit with the path Pi resolves, and blocks on exit 2', async () => {
    const { root, answer, seen, handlers } = await load('pi')
    answer(2, 'basalt hook: denied. no.')
    const blocked = await handlers['tool_call']!(
      { toolName: 'edit', input: { path: '@~/a.ts', edits: [{ oldText: 'x', newText: 'y' }] } },
      ctx(root),
    )
    expect(blocked).toEqual({ block: true, reason: 'basalt hook: denied. no.' })
    expect(await handlers['tool_call']!({ toolName: 'bash', input: {} }, ctx(root))).toBeUndefined()
    expect(seen()).toEqual([
      [
        'pre-edit',
        {
          cwd: root,
          session_id: 'p1',
          tool_input: {
            file_path: join(homedir(), 'a.ts'),
            edits: [{ old_string: 'x', new_string: 'y' }],
          },
        },
      ],
    ])
  })

  it('appends findings to a successful result only, and never blocks when the shim fails', async () => {
    const { root, shim, answer, handlers } = await load('pi')
    answer(2, 'a.ts:1 basalt/x: y')
    const result = { toolName: 'write', input: { path: 'a.ts' }, content: [], isError: false }
    expect(await handlers['tool_result']!(result, ctx(root))).toEqual({
      content: [{ type: 'text', text: 'a.ts:1 basalt/x: y' }],
    })
    expect(await handlers['tool_result']!({ ...result, isError: true }, ctx(root))).toBeUndefined()
    rmSync(shim)
    expect(await handlers['tool_call']!(result, ctx(root))).toBeUndefined()
  })

  it('asks for one more turn when the stop re-check finds something', async () => {
    const { root, answer, seen, handlers } = await load('pi')
    const settle = () => handlers['agent_before_settle']!({ entries: ['kept'] }, ctx(root))
    expect(await settle()).toBeUndefined()
    answer(2, 'a.ts:1 basalt/x: y')
    expect(await settle()).toEqual({
      entries: [
        'kept',
        {
          type: 'custom_message',
          customType: 'basalt-hook',
          content: 'a.ts:1 basalt/x: y',
          display: true,
        },
      ],
      continue: true,
    })
    expect(seen().at(-1)).toEqual(['stop', { cwd: root, session_id: 'p1' }])
  })
})
