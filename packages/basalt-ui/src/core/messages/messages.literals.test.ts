import { describe, expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import ts from 'typescript'

const MESSAGES = import.meta.dirname
const SRC = join(MESSAGES, '..', '..')

/** Directories that are not reader text: the catalogue itself, developer tooling and build code. */
/** `messages/` holds the translated packs. */
const SKIPPED_DIRS = ['core/messages', 'messages', 'cli', 'lint', 'vite', 'testing']
const SKIPPED_FILE =
  /\.(test|type-guard|golden|guard|contract|type-test)\.tsx?$|\.test-support\.tsx?$|\.d\.ts$|(^|\/)surfaces\.ts$/

/** A prop, property or parameter whose value is shown to a reader (`label`, `emptyText`, `aria-label`, `countLabel`). */
const TEXT_NAME =
  /^(title|alt|placeholder|label|description|emptyText|message|heading|header|summary|tooltip|prompt|subtitle|help|aria-(label|description|roledescription|valuetext|placeholder|errormessage))$|(Label|Title|Message|Heading|Tooltip|Prompt|Summary|Header|Description|Placeholder)$/
/** A variable whose object or string value is all reader text (`const RAIL_TEXT = { ... }`). */
const TEXT_VARIABLE = /(_TEXT|Labels|Messages|Copy)$/
const HAS_LETTER = /\p{L}/u
/** A message key (`table.retry`): dotted lower-case identifiers, never shown. */
const MESSAGE_KEY = /^[a-z][\w-]*(\.[\w-]+)+$/
const WORD = /^\p{L}+[.,:;!?…’']?$/u
/** A property that holds a caller's words, whose `??` fallback is therefore reader text. */
const FALLBACK_NAME = /^(note|hint|noun|caption|word)$/
const LABEL_WORD = /^\p{Lu}\p{Ll}+[.…!?:]?$/u
/** Developer-facing text: a thrown Error, a console line, a dev warning. */
const DEV_CALL = /^(console\.\w+|devWarn|warn)$|Error$/

export type Finding = { file: string; line: number; text: string; why: string }

/** `why` narrows an exemption to one kind of finding, so a file's other kinds still fail. */
type Exemption = { file: string; text?: string; why?: string; reason: string }

/** Every exemption names its file (and the exact string when a file has other text), and why it is not reader text. */
const EXEMPT: Exemption[] = [
  {
    file: 'tokens/table.ts',
    reason: 'token role descriptions: developer documentation of the generated token list',
  },
  {
    file: 'tokens/chart-vars.ts',
    reason: 'developer error text about a palette role, thrown to the developer',
  },
  { file: 'tokens/emit.ts', reason: 'the CSS header comment that names the generating command' },
  {
    file: 'tokens/emit-dtcg.ts',
    text: 'em: multiply by the font size',
    reason: 'the $description of a token in the generated DTCG file, read by developers',
  },
  {
    file: 'core/shot-flag.ts',
    reason:
      'the error and empty texts a design-shot round forces, drawn only under the shot runner',
  },
  {
    file: 'ai/catalog/validate.ts',
    reason: 'validation errors of a developer-written AI catalogue, read by the developer',
  },
  {
    file: 'table/invariants/harness.tsx',
    reason: 'invariant test harness fixture: sample labels, not shipped reader text',
  },
  {
    file: 'shell/menu-template.ts',
    reason: 'native-menu accelerator vocabulary the host dispatches, not reader text',
  },
  { file: 'core/cn.ts', reason: 'Tailwind class-name lists, not reader text' },
  {
    file: 'charts/track.ts',
    text: 'absolute top-0 whitespace-nowrap tabular-nums text-muted-foreground',
    reason: 'a class list',
  },
  { file: 'core/frame-figure.tsx', text: 'min-w-0 truncate', reason: 'a class list' },
  { file: 'astro/fonts.ts', text: 'Nunito Sans', reason: 'font family name' },
  {
    file: 'table/core/kinds.tsx',
    text: 'neutral',
    reason: 'the tone of a status heading with no tone rule',
  },
  { file: 'astro/fonts.ts', text: 'Hubot Sans', reason: 'font family name' },
  { file: 'astro/fonts.ts', text: 'JetBrains Mono', reason: 'font family name' },
  {
    file: 'data/unwrap.ts',
    text: 'Network request failed',
    reason:
      "developer-facing Error message of a failed request (the reader sees the frame's own line)",
  },
  {
    file: 'common/server-error.ts',
    text: 'Request failed with status ',
    reason: 'the fallback for a refusal whose body says nothing, built outside React',
  },
  {
    file: 'data/live/freshness.ts',
    text: 'Request failed',
    reason: 'developer-facing fallback of a raw error message',
  },
  {
    file: 'core/channel.ts',
    text: 'channel reset: ',
    reason: 'developer-facing ChannelReset Error message',
  },
  {
    file: 'common/errors.ts',
    reason: 'the diagnostic message table: every line is thrown or logged for the developer',
  },
  {
    file: 'router/controls/widgets.ts',
    text: 'widgets belong on a page store, not a global',
    reason: 'developer-facing error text',
  },
  {
    file: 'shell/commands/define-commands.ts',
    text: 'the nav item at position ',
    reason: 'developer-facing owner name in a thrown chord conflict',
  },
  { file: 'shell/app-shell-host.ts', text: 'newest', reason: 'a claim policy name' },
  { file: 'page/core/panel-store.ts', text: 'rejected', reason: 'a promise status, not text' },
  { file: 'ui/sheet.tsx', text: 'rejected', reason: 'a promise status, not text' },
  { file: 'ui/tree.tsx', text: 'use no memo', reason: 'the React Compiler directive' },
  { file: 'page/page-bar.tsx', text: 'title', reason: 'a prop name' },
  { file: 'page/section.tsx', text: 'segment', reason: 'a state name' },
  {
    file: 'core/list/engine.tsx',
    text: 'M',
    reason: 'a one-letter measurement sample for the row height, never shown',
  },
  { file: 'cards/chain-view.tsx', text: 'blocks', reason: 'a marker id' },
  { file: 'cards/chain-view.tsx', text: 'done', reason: 'a marker id' },
  { file: 'cards/flow-checklist.tsx', text: 'warn', reason: 'a tone name' },
  { file: 'cards/flow-canvas.tsx', text: 'pointer', reason: 'a tool id' },
  { file: 'cards/flow-canvas.tsx', text: 'hand', reason: 'a tool id' },
  { file: 'cards/flow-canvas.tsx', text: 'none', reason: 'a tone name' },
  { file: 'cards/flow-canvas.tsx', text: 'info', reason: 'a tone name' },
  { file: 'cards/flow-canvas.tsx', text: 'warn', reason: 'a tone name' },
  { file: 'cards/flow-canvas.tsx', text: 'bad', reason: 'a tone name' },
  { file: 'cards/event-list.tsx', text: 'weekday', reason: 'an Intl option value' },
  { file: 'cards/event-list.tsx', text: 'short', reason: 'an Intl option value' },
  { file: 'cards/edge-path.ts', reason: 'SVG path data' },
  { file: 'cards/stat-group.tsx', reason: 'a developer-facing lint message' },
  { file: 'charts/core/compile.ts', text: 'ref--label', reason: 'an SVG reference id' },
  { file: 'charts/core/compile.ts', text: 'zx', reason: 'an SVG layer id' },
  { file: 'charts/core/compile.ts', text: 'start', reason: 'an SVG text-anchor value' },
  { file: 'charts/core/compile.ts', text: 'end', reason: 'an SVG text-anchor value' },
  { file: 'charts/core/compile.ts', text: 'left', reason: 'a label placement value' },
  { file: 'charts/core/compile.ts', text: 'right', reason: 'a label placement value' },
  {
    file: 'charts/axis-gaps.ts',
    text: 'a stack',
    reason: 'a developer-facing description of a gap kind',
  },
  {
    file: 'charts/parts/chart-card-frame.tsx',
    text: 'default',
    reason: 'an object key of the error map',
  },
  { file: 'content/markdown.tsx', text: 'noreferrer noopener', reason: 'a link rel attribute' },
  { file: 'content/mermaid.tsx', text: 'noopener noreferrer', reason: 'a link rel attribute' },
  {
    file: 'table/core/kinds-cells.tsx',
    text: 'noopener noreferrer',
    reason: 'a link rel attribute',
  },
  { file: 'table/core/kinds-cells.tsx', text: 'short', reason: 'an Intl option value' },
  { file: 'controls/filter-slot.tsx', text: 'page', reason: 'a scope discriminant' },
  {
    file: 'table/parts/views-model.ts',
    text: 'not a list of views',
    reason: 'a developer-facing error message',
  },
  { file: 'table/parts/column-actions.tsx', text: 'none', reason: 'a discriminant' },
  { file: 'table/parts/group-row.tsx', text: 'client', reason: 'a value kind' },
  { file: 'static/article-layout.tsx', text: 'prev', reason: 'a pager cell kind' },
  { file: 'static/article-layout.tsx', text: 'next', reason: 'a pager cell kind' },
  { file: 'static/diagram-model.ts', text: 'M C', reason: 'an SVG path command' },
  { file: 'static/diagram.tsx', text: ' svg', reason: "a CSS selector of the part's own sheet" },
  {
    file: 'cards/data-panel.tsx',
    why: 'template fragment',
    reason: 'development warnings about a panel’s shape',
  },
  {
    file: 'cards/stat-cell.tsx',
    why: 'template fragment',
    reason: 'a development warning about too many rows',
  },
  {
    file: 'table/core/kinds.tsx',
    why: 'template fragment',
    reason: 'column definition errors thrown to the developer',
  },
  { file: 'cards/flow-canvas.tsx', why: 'template fragment', reason: 'a CSS gradient' },
  { file: 'charts/state.tsx', why: 'template fragment', reason: 'a CSS color-mix value' },
  { file: 'diff/diff-body.tsx', why: 'template fragment', reason: 'a CSS color-mix value' },
  { file: 'charts/box.tsx', why: 'template fragment', reason: 'a CSS length' },
  { file: 'shell/parts/rail-search.tsx', text: 'Mod', reason: 'a key token `Kbd` names itself' },
  { file: 'shell/parts/rail-search.tsx', text: 'K', reason: 'a letter key' },
  {
    file: 'core/chord.ts',
    why: 'capitalised word',
    reason: 'key names as the hotkey library spells them',
  },
  { file: 'ai/composer.tsx', text: 'Files', reason: 'the DataTransfer type of a dragged file' },
  { file: 'ui/tree.tsx', text: 'Enter', reason: 'a KeyboardEvent key name' },
  { file: 'ui/tree.tsx', text: 'Delete', reason: 'a KeyboardEvent key name' },
  { file: 'ui/segmented.tsx', text: 'Home', reason: 'a KeyboardEvent key name' },
  { file: 'ui/segmented.tsx', text: 'End', reason: 'a KeyboardEvent key name' },
  { file: 'page/toc-click-pin.ts', text: 'Home', reason: 'a KeyboardEvent key name' },
  { file: 'page/toc-click-pin.ts', text: 'End', reason: 'a KeyboardEvent key name' },
  { file: 'cards/mail-list.tsx', text: 'Home', reason: 'a KeyboardEvent key name' },
  { file: 'cards/mail-list.tsx', text: 'End', reason: 'a KeyboardEvent key name' },
  { file: 'charts/parts/interval-track.tsx', text: 'Home', reason: 'a KeyboardEvent key name' },
  { file: 'charts/parts/interval-track.tsx', text: 'End', reason: 'a KeyboardEvent key name' },
  { file: 'table/parts/order-list.tsx', text: 'Home', reason: 'a KeyboardEvent key name' },
  { file: 'table/parts/order-list.tsx', text: 'End', reason: 'a KeyboardEvent key name' },
  { file: 'shell/commands/bindings.ts', text: 'Escape', reason: 'a KeyboardEvent key name' },
  { file: 'core/format.ts', text: 'Sep', reason: 'the English month fix-up over Intl output' },
  { file: 'format/shared.ts', text: 'Sep', reason: 'the English month fix-up over Intl output' },
  {
    file: 'shell/commands/nav-commands.ts',
    text: 'Navigate',
    reason: 'a built-in group id, which `groupName` translates where it is drawn',
  },
  {
    file: 'shell/commands/shortcut-rows.ts',
    text: 'General',
    reason: 'a built-in group id, which `groupName` translates where it is drawn',
  },
  {
    file: 'shell/commands/define-commands.ts',
    why: 'capitalised word',
    reason: 'built-in group ids, which `groupName` translates where they are drawn',
  },
  {
    file: 'shell/commands/define-commands.ts',
    why: 'direct English read',
    reason:
      "the built-in commands' English labels, which `commandLabel` translates by id where they are drawn",
  },
  {
    file: 'controls/submit.ts',
    why: 'direct English read',
    reason: "the form error's mark, which `useShownError` translates where it is drawn",
  },
  {
    file: 'charts/parts/heatmap.tsx',
    text: 'Heatmap',
    reason: 'the owner name of a thrown key error',
  },
  {
    file: 'charts/parts/treemap.tsx',
    text: 'Treemap',
    reason: 'the owner name of a thrown key error',
  },
  { file: 'search/site-search-frame.tsx', text: 'Ctrl K', reason: 'a key cap: the chord itself' },
  { file: 'shell/app-shell.tsx', text: 'show', reason: 'a mode value of `compactHeader`' },
  { file: 'astro/parts.ts', why: 'capitalised word', reason: 'part names: export identifiers' },
  { file: 'astro/crawl.ts', text: 'Googlebot', reason: 'a crawler token of robots.txt' },
  { file: 'astro/crawl.ts', text: 'Applebot', reason: 'a crawler token of robots.txt' },
  { file: 'astro/crawl.ts', text: 'description', reason: 'a head meta name' },
  {
    file: 'astro/crawl.ts',
    text: 'missing description: ',
    reason: 'a build log line, developer text',
  },
  { file: 'astro/head.ts', text: 'Person', reason: 'a JSON-LD type' },
  { file: 'astro/head.ts', text: 'Article', reason: 'a JSON-LD type' },
  { file: 'astro/head.ts', text: 'Organization', reason: 'a JSON-LD type' },
  { file: 'astro/share-image.ts', text: 'og:title', reason: 'a meta property name' },
  { file: 'astro/share-image.ts', text: 'og:description', reason: 'a meta property name' },
  { file: 'astro/share-image.ts', text: 'description', reason: 'a meta tag name' },
  { file: 'astro/index.ts', text: ' share images', reason: 'a build log line' },
  { file: 'astro/search.ts', text: 'search:  pages indexed', reason: 'a build log line' },
  ...['the account', 'the workspace switcher', 'the favorites'].map((text) => ({
    file: 'shell/parts/mobile/section-nav/drawer.tsx',
    text,
    reason: 'a name in the development warning of `mobileBar={{ more: false }}`',
  })),
  {
    file: 'shell/parts/mobile/section-nav/drawer.tsx',
    why: 'template fragment',
    reason: 'the development warning of `mobileBar={{ more: false }}`',
  },
]

function sourcesUnder(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : sourcesUnder(path)
    const rel = relative(SRC, path)
    if (SKIPPED_FILE.test(rel) || !/\.tsx?$/.test(entry.name)) return []
    return SKIPPED_DIRS.some((dir) => rel === dir || rel.startsWith(dir + '/')) ? [] : [path]
  })
}

function literalText(node: ts.Node): string {
  if (ts.isTemplateExpression(node)) {
    return [node.head.text, ...node.templateSpans.map((span) => span.literal.text)].join('')
  }
  return (node as ts.StringLiteral | ts.NoSubstitutionTemplateLiteral).text
}

/** The string and template literals an expression can yield as text: not JSX (its own attributes are checked), not types. */
function textLiterals(node: ts.Node, out: ts.Node[] = []): ts.Node[] {
  if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node) || ts.isJsxFragment(node))
    return out
  if (ts.isTypeNode(node)) return out
  if (
    ts.isStringLiteral(node) ||
    ts.isNoSubstitutionTemplateLiteral(node) ||
    ts.isTemplateExpression(node)
  ) {
    out.push(node)
  }
  ts.forEachChild(node, (child) => {
    textLiterals(child, out)
  })
  return out
}

/** Selectors, paths, class lists, tokens and one-letter marks are not reader text. */
const CODE_SHAPE =
  /[[\]{}=<>#;|&*\\]|^\s*-|(^|\s)-?--|^[a-z0-9]+(-[a-z0-9]+)+$|\bpx$|^\s*[MLHVCSZmlhvcsz]\s/
function isReaderLiteral(text: string): boolean {
  const trimmed = text.trim()
  if (MESSAGE_KEY.test(trimmed) || CODE_SHAPE.test(text)) return false
  return (trimmed.match(/\p{L}/gu) ?? []).length >= 2
}

/** Two or more plain words (no hyphen, colon, bracket or digit): prose, not a class list or a token. */
function isSentence(text: string): boolean {
  const words = text.trim().split(/\s+/)
  return words.length >= 2 && words.every((word) => WORD.test(word))
}

/** A word set off by a space or punctuation inside a template: the glue of a concatenated sentence (`${a}, favourable`). */
const GLUED_WORD = /(^|[\s,(])\p{L}{2,}([\s.,:;!?)]|$)/u
/** Class lists, CSS values, selectors and hyphenated tokens, which glue words with spaces too. */
const GLUE_CODE = /[[\]{}=<>#;|&*\\]|(^|\s)[a-z]+-[a-z0-9/.-]+|\w:\w|\bpx\b|var\(/u

const isFragment = (part: string): boolean =>
  /\s/u.test(part) && GLUED_WORD.test(part) && !GLUE_CODE.test(part)

/** The calls whose first argument is a selector or an element type, never printed: `querySelector('button, a')`, `renderElement('button', props, child)`. */
const SELECTOR_OR_TYPE_CALLS = new Set([
  'querySelector',
  'querySelectorAll',
  'closest',
  'matches',
  'createElement',
  'renderElement',
])

/** A literal the code branches on, indexes, tests for a key, or passes as a selector or element type: never printed. */
function isNeverPrinted(node: ts.Node): boolean {
  const parent = node.parent
  if (ts.isCaseClause(parent) || ts.isElementAccessExpression(parent)) return true
  if (ts.isBinaryExpression(parent)) {
    // `'links' in tabs`: the key tested is a property name; the text beside it is not.
    if (parent.operatorToken.kind === ts.SyntaxKind.InKeyword) return parent.left === node
    return [
      ts.SyntaxKind.EqualsEqualsEqualsToken,
      ts.SyntaxKind.ExclamationEqualsEqualsToken,
    ].includes(parent.operatorToken.kind)
  }
  if (ts.isCallExpression(parent) && parent.arguments[0] === node) {
    const callee = parent.expression
    const name = ts.isIdentifier(callee)
      ? callee.text
      : ts.isPropertyAccessExpression(callee)
        ? callee.name.text
        : ''
    return SELECTOR_OR_TYPE_CALLS.has(name)
  }
  return false
}

function inDevCode(node: ts.Node): boolean {
  for (let n: ts.Node | undefined = node.parent; n && !ts.isSourceFile(n); n = n.parent) {
    if (ts.isThrowStatement(n)) return true
    if (ts.isNewExpression(n) && DEV_CALL.test(n.expression.getText())) return true
    if (ts.isCallExpression(n) && DEV_CALL.test(n.expression.getText())) return true
  }
  return false
}

function inMarkup(node: ts.Node): boolean {
  for (let n: ts.Node | undefined = node.parent; n && !ts.isSourceFile(n); n = n.parent) {
    if (ts.isJsxAttribute(n) || ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) return true
    if (ts.isTypeNode(n)) return true
  }
  return false
}

function propertyName(
  node: ts.PropertyAssignment | ts.ParameterDeclaration | ts.VariableDeclaration | ts.JsxAttribute,
): string | undefined {
  const name = node.name
  return ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isPrivateIdentifier(name)
    ? name.text
    : undefined
}

/** Every reader-visible literal of one source text, with the reason it counts. */
export function scanSource(file: string, text: string): Finding[] {
  const source = ts.createSourceFile(
    file,
    text,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )
  // The names this source imports from the catalogue's area modules.
  const areas = new Set(
    source.statements.flatMap((statement) => {
      if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier))
        return []
      if (!/(^|\/)messages\/[a-z-]+$/.test(statement.moduleSpecifier.text)) return []
      const named = statement.importClause?.namedBindings
      return named !== undefined && ts.isNamedImports(named)
        ? named.elements.map((element) => element.name.text)
        : []
    }),
  )
  const findings = new Map<string, Finding>()
  const report = (node: ts.Node, shown: string, why: string): void => {
    const { line } = source.getLineAndCharacterOfPosition(node.getStart(source))
    const key = `${node.pos}:${shown}`
    if (!findings.has(key)) findings.set(key, { file, line: line + 1, text: shown, why })
  }
  const reportLiterals = (node: ts.Node, why: string): void => {
    for (const literal of textLiterals(node)) {
      const shown = literalText(literal)
      if (isReaderLiteral(shown) && !inDevCode(literal) && !isNeverPrinted(literal))
        report(literal, shown, why)
    }
  }
  const visit = (node: ts.Node): void => {
    if (
      ts.isJsxText(node) &&
      HAS_LETTER.test(node.getText(source).replace(/&\w+;|&#\d+;/g, '')) &&
      !inDevCode(node)
    ) {
      report(node, node.getText(source).trim(), 'JSX text')
    }
    if (ts.isJsxAttribute(node) && node.initializer) {
      const name = node.name.getText(source)
      if (TEXT_NAME.test(name)) reportLiterals(node.initializer, `${name} attribute`)
    }
    if (
      ts.isJsxExpression(node) &&
      node.expression &&
      (ts.isJsxElement(node.parent) || ts.isJsxFragment(node.parent))
    ) {
      reportLiterals(node.expression, 'JSX child expression')
    }
    // A fallback for a caller's words (`note: s.note ?? 'unavailable'`) is reader text, one lower-case word or not.
    if (
      ts.isPropertyAssignment(node) &&
      FALLBACK_NAME.test(propertyName(node) ?? '') &&
      ts.isBinaryExpression(node.initializer) &&
      [ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.BarBarToken].includes(
        node.initializer.operatorToken.kind,
      )
    ) {
      reportLiterals(node.initializer.right, `${propertyName(node)} fallback`)
    }
    if (ts.isPropertyAssignment(node) && TEXT_NAME.test(propertyName(node) ?? '')) {
      reportLiterals(node.initializer, `${propertyName(node)} property`)
    }
    if (ts.isParameter(node) && node.initializer && TEXT_NAME.test(propertyName(node) ?? '')) {
      reportLiterals(node.initializer, `${propertyName(node)} default`)
    }
    // A destructured default (`{ label = 'View' }`, `'aria-label': ariaLabel = 'Progress'`): the property's name counts.
    if (ts.isBindingElement(node) && node.initializer) {
      const prop = node.propertyName ?? node.name
      const name = ts.isIdentifier(prop) || ts.isStringLiteral(prop) ? prop.text : ''
      if (TEXT_NAME.test(name)) reportLiterals(node.initializer, `${name} default`)
    }
    // One capitalised word is a label wherever it stands: a fallback list (`?? ['Yes', 'No']`), an argument.
    if (
      (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) &&
      LABEL_WORD.test(node.text) &&
      !inMarkup(node) &&
      !inDevCode(node) &&
      !isNeverPrinted(node)
    ) {
      report(node, node.text, 'capitalised word')
    }
    // The English table read directly skips the provider, so no pack and no override reaches that string.
    if (
      ts.isElementAccessExpression(node) &&
      ts.isIdentifier(node.expression) &&
      areas.has(node.expression.text) &&
      ts.isStringLiteral(node.argumentExpression)
    ) {
      report(node, node.argumentExpression.text, 'direct English read')
    }
    if (ts.isVariableDeclaration(node) && node.initializer) {
      const name = propertyName(node) ?? ''
      if (TEXT_NAME.test(name) || TEXT_VARIABLE.test(name))
        reportLiterals(node.initializer, `${name} variable`)
    }
    if (
      ts.isStringLiteral(node) ||
      ts.isNoSubstitutionTemplateLiteral(node) ||
      ts.isTemplateExpression(node)
    ) {
      const shown = literalText(node)
      if (isSentence(shown) && !inMarkup(node) && !inDevCode(node) && !isNeverPrinted(node))
        report(node, shown, 'sentence')
    }
    // Only in a component file: a `.ts` template with words is almost always a developer's error text.
    if (
      file.endsWith('x') &&
      ts.isTemplateExpression(node) &&
      !inMarkup(node) &&
      !inDevCode(node)
    ) {
      const parts = [node.head.text, ...node.templateSpans.map((span) => span.literal.text)]
      for (const part of parts) if (isFragment(part)) report(node, part, 'template fragment')
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return [...findings.values()]
}

/** The findings of one file that no exemption covers and that fail the tree; an exemption a finding meets is marked used. */
function failingIn(file: string, text: string, used: Set<Exemption>): Finding[] {
  return scanSource(file, text).flatMap((finding) => {
    const exemption = EXEMPT.find(
      (e) =>
        e.file === file &&
        (e.text === undefined || e.text === finding.text) &&
        (e.why === undefined || e.why === finding.why),
    )
    if (exemption) used.add(exemption)
    if (exemption || !isBlocking(finding)) return []
    return [finding]
  })
}

/** The findings of the whole tree that no exemption covers, and the exemptions that matched nothing. */
function scanTree(): { open: Finding[]; unused: Exemption[] } {
  const used = new Set<Exemption>()
  const open: Finding[] = []
  for (const path of sourcesUnder(SRC)) {
    const file = relative(SRC, path)
    open.push(...failingIn(file, readFileSync(path, 'utf8'), used))
  }
  return { open, unused: EXEMPT.filter((e) => !used.has(e)) }
}

/** The word-only reports judge a string by its words, not its place. They caught CSS values, font names and class lists far more often than reader text, so they still scan but do not fail the tree; the position rules do. */
const WORD_ONLY_WHY = ['sentence', 'template fragment']
const isBlocking = (finding: Finding): boolean => !WORD_ONLY_WHY.includes(finding.why)

const show = (f: Finding): string =>
  `${f.file}:${f.line} [${f.why}] ${JSON.stringify(f.text).slice(0, 70)}`

describe('messages.literals', () => {
  test('the scanner catches a JSX text, an aria-label, a template and a lower-case word', () => {
    const seeded = scanSource(
      'ui/seeded.tsx',
      [
        'export const A = ({ ok, n }: { ok: boolean; n: number }) => (',
        '  <div>',
        '    <p>Retry later</p>',
        '    <button aria-label="Close" />',
        '    <span>{`${n} more`}</span>',
        '    <span title={String(n)}>{[n].map((v) => `${v}, favourable`)}</span>',
        "    <span>{ok ? 'live' : 'unavailable'}</span>",
        '  </div>',
        ')',
        "import { shell } from '../core/messages/shell'",
        "export const B = ({ 'aria-label': named = 'progress bar', label = 'View' }) => null",
        "export const words = (given?: string[]) => given ?? ['Yes', 'No']",
        "export const direct = shell['shell.commandPalette']",
        "export const failed = (s: { note?: string }) => ({ note: s.note ?? 'unavailable' })",
      ].join('\n'),
    )
    const texts = seeded.map((f) => f.text)
    expect(texts).toContain('Retry later')
    expect(texts).toContain('Close')
    expect(texts).toContain(' more')
    expect(texts).toContain('unavailable')
    expect(texts).toContain(', favourable')
    for (const missed of [
      'progress bar',
      'View',
      'Yes',
      'No',
      'shell.commandPalette',
      'unavailable',
    ])
      expect(texts).toContain(missed)
  })

  test('the scanner skips a string that is never printed, and still reads the text beside it', () => {
    const seeded = scanSource(
      'ui/never-printed.tsx',
      [
        "export const A = (tabs: object) => <p>{'links' in tabs ? 'Open all' : null}</p>",
        "export const B = (root: Element) => (root.querySelectorAll('button, a').length > 0 ? 'Show all rows' : '')",
        "export const C = () => <p>{renderElement('button', { 'data-slot': 'mark' }, 'Mark all read')}</p>",
      ].join('\n'),
    )
    const texts = seeded.map((f) => f.text)
    for (const printed of ['Open all', 'Show all rows', 'Mark all read'])
      expect(texts).toContain(printed)
    for (const skipped of ['links', 'button, a', 'button']) expect(texts).not.toContain(skipped)
  })

  test('a word-only report of a CSS value or a font name does not fail the tree; a position report still does', () => {
    const fixture = [
      'export const rule = (n: number) => `${n}px dashed `',
      'export const frame = (n: number) => `${n} solid transparent`',
      "export const FONTS = ['Nunito Sans', 'Hubot Sans', 'JetBrains Mono']",
    ].join('\n')
    expect(scanSource('ui/code-shapes.tsx', fixture).length).toBeGreaterThan(0)
    expect(failingIn('ui/code-shapes.tsx', fixture, new Set())).toEqual([])
    const withText = `${fixture}\nexport const Row = () => <p>Retry later</p>`
    expect(failingIn('ui/code-shapes.tsx', withText, new Set()).map((f) => f.text)).toEqual([
      'Retry later',
    ])
  })

  test('no reader-visible string sits outside core/messages', () => {
    const { open } = scanTree()
    expect(open.map(show)).toEqual([])
  })

  test('every exemption names a file that exists and matches a finding', () => {
    const { unused } = scanTree()
    expect(unused).toEqual([])
  })
})
