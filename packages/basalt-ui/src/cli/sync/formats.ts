/**
 * The one shipped agent file rewritten into the form a harness reads. A skill outside `.claude/`
 * folds Claude Code's `when_to_use` into `description` (the others read only `description`) and
 * quotes it, since a plain YAML scalar holding `: ` is an error to a strict parser. A subagent is
 * Codex TOML (`name`, `description`, `developer_instructions`) or an OpenCode `mode: subagent`
 * markdown file. The body is the shipped text in every form.
 */
import type { AgentFormat } from '../harness'

type Front = { fields: [string, string][]; body: string }

/** The single-line `key: value` fields of a frontmatter block and the text after it; null without one. */
function frontOf(text: string): Front | null {
  const match = /^---\n([\s\S]*?)\n---\n?/.exec(text)
  if (match === null) return null
  const fields = (match[1] ?? '').split('\n').flatMap((line): [string, string][] => {
    const at = line.indexOf(':')
    return at <= 0 ? [] : [[line.slice(0, at).trim(), line.slice(at + 1).trim()]]
  })
  return { fields, body: text.slice(match[0].length) }
}

/** A YAML scalar's text: a quoted one unquoted, a plain one as written. */
function scalar(value: string): string {
  if (/^".*"$/.test(value)) return JSON.parse(value) as string
  if (/^'.*'$/.test(value)) return value.slice(1, -1).replaceAll("''", "'")
  return value
}

const field = (front: Front, key: string): string | undefined => {
  const value = front.fields.find(([k]) => k === key)?.[1]
  return value === undefined ? undefined : scalar(value)
}

/** A SKILL.md as the Agent Skills readers take it: `when_to_use` folded into a quoted `description`. */
export function portableSkill(text: string): string {
  const front = frontOf(text)
  if (front === null) return text
  const description = [field(front, 'description'), field(front, 'when_to_use')]
    .filter((part): part is string => part !== undefined && part !== '')
    .join(' ')
  const lines = front.fields
    .filter(([key]) => key !== 'when_to_use')
    .map(([key, value]) =>
      key === 'description' ? `description: ${JSON.stringify(description)}` : `${key}: ${value}`,
    )
  return `---\n${lines.join('\n')}\n---\n${front.body}`
}

/** The subagent file a harness reads, and the extension it takes. */
export function subagentFor(text: string, format: AgentFormat): { text: string; ext: string } {
  const front = frontOf(text)
  if (format === 'claude' || front === null) return { text, ext: '.md' }
  const name = field(front, 'name') ?? ''
  const description = field(front, 'description') ?? ''
  if (format === 'opencode') {
    return {
      ext: '.md',
      text: `---\ndescription: ${JSON.stringify(description)}\nmode: subagent\n---\n${front.body}`,
    }
  }
  // A TOML literal string keeps the body byte for byte; a body holding ''' falls back to a basic one.
  const body = front.body.includes("'''") ? JSON.stringify(front.body) : `'''\n${front.body}'''`
  return {
    ext: '.toml',
    text: `name = ${JSON.stringify(name)}\ndescription = ${JSON.stringify(description)}\ndeveloper_instructions = ${body}\n`,
  }
}

/** The `paths:` items of a rule's frontmatter, unquoted; none when it is unscoped. */
export function rulePaths(text: string): string[] {
  const block = /^---\n[\s\S]*?^paths:\n((?:[ \t]+- .*\n)+)/m.exec(text)?.[1] ?? ''
  return [...block.matchAll(/^[ \t]+- (.*)$/gm)].map(([, item]) => scalar((item ?? '').trim()))
}
