/**
 * `ts.createProgram` over one parse of the tree. The three generators (`gen-docs`, `gen-ui`, `gen-llms`) read the
 * same 1,900 source files and the same `node_modules` declarations; in one process (`gen-check.ts`) the second and
 * the third program take the parsed and bound files of the first. A file
 * is taken only while its text is unchanged: the gate tests edit a fixture tree between two runs in one process. Each program keeps its own checker, so a printed
 * type (union order follows the order a checker meets its types in) is what a process of its own prints.
 */
import ts from 'typescript'

const parsed = new Map<string, ts.SourceFile | undefined>()

export function createProgram(
  rootNames: readonly string[],
  options: ts.CompilerOptions,
): ts.Program {
  const host = ts.createCompilerHost(options)
  const parse = host.getSourceFile.bind(host)
  host.getSourceFile = (fileName, languageVersion, onError, fresh) => {
    const key = `${fileName}\0${JSON.stringify(languageVersion)}`
    const known = parsed.get(key)
    if (known !== undefined && fresh !== true && known.text === host.readFile(fileName))
      return known
    const file = parse(fileName, languageVersion, onError, fresh)
    parsed.set(key, file)
    return file
  }
  return ts.createProgram(rootNames, options, host)
}
