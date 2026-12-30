/**
 * The type names a rendered signature uses, and the names the language or React owns. Shared by the
 * docs generator (scripts/gen-docs.ts), `basalt-ui docs <Type>` and the test that walks every signature.
 */

/** Names a signature uses that the language or React owns: never a published export. */
export const BUILTIN_NAMES: ReadonlySet<string> = new Set([
  'any',
  'unknown',
  'never',
  'void',
  'undefined',
  'null',
  'true',
  'false',
  'object',
  'string',
  'number',
  'boolean',
  'bigint',
  'symbol',
  'readonly',
  'extends',
  'keyof',
  'typeof',
  'infer',
  'const',
  'new',
  'in',
  'as',
  'is',
  'returns',
  'Array',
  'ReadonlyArray',
  'Record',
  'Partial',
  'Required',
  'Readonly',
  'Pick',
  'Omit',
  'Exclude',
  'Extract',
  'NonNullable',
  'Parameters',
  'ReturnType',
  'Awaited',
  'Promise',
  'PromiseLike',
  'Map',
  'Set',
  'ReadonlySet',
  'Int32Array',
  'ArrayBufferLike',
  'Date',
  'Error',
  'Function',
  'Object',
  'String',
  'Number',
  'Boolean',
  'Symbol',
  'PropertyKey',
  'Iterable',
  'Element',
  'HTMLElement',
  'Event',
  'MouseEvent',
  'KeyboardEvent',
  'ChangeEvent',
  'FocusEvent',
  'ReactElement',
  'ReactNode',
  'ReactPortal',
  'ComponentProps',
  'ComponentType',
  'CSSProperties',
  'RefObject',
  'MutableRefObject',
  'JSX',
  'NoInfer',
  'Blob',
  'HeadersInit',
  'RequestCredentials',
  'FC',
  'FunctionComponent',
  'PropsWithChildren',
])

/** The identifiers a signature names as code: comments, strings, notes, property keys and members left out. */
export function namesIn(signature: string): string[] {
  const code = signature
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '')
    .replace(/\[with [^\]]*\]/g, '')
    .replace(/"[^"\n]*"|'[^'\n]*'|`[^`\n]*`/g, '')
    .replace(/\.[A-Za-z_$][\w$]*/g, '')
    .replace(/[A-Za-z_$][\w$]*\??(?=\s*:)/g, '')
  return [...new Set(code.match(/[A-Za-z_$][\w$]*/g) ?? [])]
}

/** The PascalCase names of a text that may be types: no built-in, no language word. */
export const typeNamesIn = (text: string): string[] =>
  namesIn(text).filter((name) => /^[A-Z]/.test(name) && !BUILTIN_NAMES.has(name))
