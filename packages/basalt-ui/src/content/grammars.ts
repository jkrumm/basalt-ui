/**
 * The curated lazy grammar loaders of `CodeBlock`, one dynamic import each, so one chunk each. Every
 * subpath is a real `@shikijs/langs/*` export named like its key. `@shikijs/langs` and
 * `@shikijs/themes` are dependencies of basalt-ui in their own right, not only transitives of
 * `shiki`: an isolated install layout resolves what a package declares, for its types too.
 *
 * Its own module because `basalt({ codeLanguages })` replaces it with the declared subset
 * (`src/vite/code-languages.ts`), which is how the other grammars stay out of an app's build. It
 * exports `LANG_LOADERS` and nothing else.
 */
export const LANG_LOADERS: Record<string, () => Promise<unknown>> = {
  typescript: () => import('@shikijs/langs/typescript'),
  tsx: () => import('@shikijs/langs/tsx'),
  javascript: () => import('@shikijs/langs/javascript'),
  jsx: () => import('@shikijs/langs/jsx'),
  json: () => import('@shikijs/langs/json'),
  jsonc: () => import('@shikijs/langs/jsonc'),
  bash: () => import('@shikijs/langs/bash'),
  sh: () => import('@shikijs/langs/sh'),
  zsh: () => import('@shikijs/langs/zsh'),
  css: () => import('@shikijs/langs/css'),
  html: () => import('@shikijs/langs/html'),
  yaml: () => import('@shikijs/langs/yaml'),
  markdown: () => import('@shikijs/langs/markdown'),
  sql: () => import('@shikijs/langs/sql'),
  python: () => import('@shikijs/langs/python'),
  go: () => import('@shikijs/langs/go'),
  rust: () => import('@shikijs/langs/rust'),
  diff: () => import('@shikijs/langs/diff'),
  toml: () => import('@shikijs/langs/toml'),
  dockerfile: () => import('@shikijs/langs/dockerfile'),
}
