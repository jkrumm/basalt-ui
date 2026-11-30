/**
 * Writes `surface.tsx` in the working directory: a consumer's namespace import of every typed
 * subpath the installed basalt-ui publishes, the `ui/*` pattern expanded to its primitives.
 * scripts/pack-test.sh compiles it with each TypeScript the package supports.
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'

const root = 'node_modules/basalt-ui'
const { exports } = JSON.parse(readFileSync(`${root}/package.json`, 'utf8'))

const typed = Object.entries(exports).filter(([, target]) => target?.types !== undefined)
const primitives = readdirSync(`${root}/src/ui`)
  .filter((file) => /^[\w-]+\.tsx$/.test(file))
  .map((file) => file.slice(0, -'.tsx'.length))

const subpaths = typed.flatMap(([key]) => {
  if (!key.includes('*')) return [key]
  if (key !== './ui/*') throw new Error(`consumer-surface: no expansion for the pattern ${key}`)
  // A name the exports map nulls out (the slot table, the stub barrel) is not published.
  return primitives.map((name) => `./ui/${name}`).filter((subpath) => exports[subpath] !== null)
})
const specifiers = subpaths.map((subpath) => `basalt-ui${subpath.slice(1)}`)
const imports = specifiers.map((specifier, i) => `import * as m${i} from '${specifier}'`)

writeFileSync(
  'surface.tsx',
  `${imports.join('\n')}\nexport const surface = [${specifiers.map((_, i) => `m${i}`).join(', ')}]\n`,
)
console.log(`consumer surface: ${specifiers.length} subpaths`)
