
// Pi loads this extension from .pi/extensions/ when started in this directory and the project is trusted.
import { homedir } from 'node:os'

/** The path as Pi's file tools resolve it: a leading `@` dropped, `~` expanded, odd spaces plain. */
function toolPath(path) {
  if (typeof path !== 'string') return path
  const plain = path.replace(/[\u00A0\u2000-\u200A\u202F\u205F\u3000]/g, ' ').replace(/^@/, '')
  return plain.replace(/^~(?=$|\/)/, () => homedir())
}

/** The event's `tool_input` for a file tool, or null for every other tool. */
function toolInput(tool, input) {
  if (tool === 'write') return { file_path: toolPath(input?.path), content: input?.content }
  if (tool !== 'edit') return null
  return {
    file_path: toolPath(input?.path),
    edits: input?.edits?.map((e) => ({ old_string: e?.oldText, new_string: e?.newText })),
  }
}

export default function basaltHook(pi) {
  const base = (ctx) => ({ cwd: ctx.cwd, session_id: ctx.sessionManager.getSessionId() })
  const run = async (event, call, ctx) => {
    const tool_input = toolInput(call.toolName, call.input)
    return tool_input === null ? {} : runShim(event, { ...base(ctx), tool_input })
  }
  pi.on('tool_call', async (call, ctx) => {
    const { block } = await run('pre-edit', call, ctx)
    if (block !== undefined) return { block: true, reason: block }
  })
  pi.on('tool_result', async (call, ctx) => {
    if (call.isError) return
    const { block, context, note } = await run('post-edit', call, ctx)
    const text = block ?? context ?? once(ctx.sessionManager.getSessionId(), note)
    if (text !== undefined) return { content: [...call.content, { type: 'text', text }] }
  })
  // The stop re-check: findings send the agent back for one more turn; the CLI bounds it per session.
  pi.on('agent_before_settle', async (event, ctx) => {
    const { block } = await runShim('stop', base(ctx))
    if (block === undefined) return
    const entry = { type: 'custom_message', customType: 'basalt-hook', content: block, display: true }
    return { entries: [...event.entries, entry], continue: true }
  })
}
