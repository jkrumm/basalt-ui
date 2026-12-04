
// OpenCode 2 loads this plugin from .opencode/plugins/. It has no end-of-turn re-check.

/** The event's `tool_input` for a file tool, or null for every other tool. */
function toolInput(tool, input) {
  if (tool === 'write') return { file_path: input?.path, content: input?.content }
  if (tool === 'edit') {
    return {
      file_path: input?.path,
      old_string: input?.oldString,
      new_string: input?.newString,
      replace_all: input?.replaceAll,
    }
  }
  // `patch` takes the apply_patch body the protocol already reads from `command`.
  return tool === 'patch' ? { command: input?.patchText } : null
}

export default {
  id: 'basalt-hook',
  async setup(ctx) {
    const run = async (event, call) => {
      const tool_input = toolInput(call.tool, call.input)
      if (tool_input === null) return {}
      return runShim(event, { cwd: ctx.location.directory, session_id: call.sessionID, tool_input })
    }
    await ctx.tool.hook('execute.before', async (call) => {
      const { block } = await run('pre-edit', call)
      // A throw is how a plugin denies a call: its message is what the model reads.
      if (block !== undefined) throw new Error(block)
    })
    await ctx.tool.hook('execute.after', async (call) => {
      if (call.status !== 'completed') return
      const { block, context, note } = await run('post-edit', call)
      const text = block ?? context ?? once(call.sessionID, note)
      if (text === undefined) return
      const { content } = call.result
      const parts = typeof content === 'string' ? [{ type: 'text', text: content }] : (content ?? [])
      call.result = { ...call.result, content: [...parts, { type: 'text', text }] }
    })
  },
}
