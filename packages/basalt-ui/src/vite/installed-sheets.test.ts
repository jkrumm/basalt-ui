import { describe, expect, it } from 'bun:test'

import { sheetsOf, withInstalledSheets } from './installed-sheets'

const APP = '/app/src/note.tsx'
const VIEW = [{ name: 'vault-view', sheets: ['basalt-ui/prose.css'] }]

describe('sheetsOf', () => {
  it('names the sheets a package file needs', () => {
    expect(sheetsOf('import { ArticleLayout } from "basalt-ui/page";')).toEqual([
      'basalt-ui/prose.css',
    ])
    expect(sheetsOf('import { DataTable } from "basalt-ui/table";')).toEqual([
      'basalt-ui/table.css',
    ])
    expect(sheetsOf('import { Markdown } from "basalt-ui/content";')).toEqual([])
  })
})

describe('withInstalledSheets', () => {
  it('appends the sheets to a module that imports the package or a subpath of it', () => {
    for (const code of [
      "import { NoteView } from 'vault-view'\n",
      "const view = await import('vault-view/panels')\n",
    ]) {
      expect(withInstalledSheets(code, APP, VIEW)).toBe(code + "\nimport 'basalt-ui/prose.css';\n")
    }
  })

  it('leaves other modules, a module with the sheet and node_modules alone', () => {
    const code = "import { NoteView } from 'vault-view'\n"
    expect(withInstalledSheets("import x from 'vault-viewer'\n", APP, VIEW)).toBeNull()
    expect(withInstalledSheets(code + "import 'basalt-ui/prose.css'\n", APP, VIEW)).toBeNull()
    expect(withInstalledSheets(code, '/app/node_modules/x/index.js', VIEW)).toBeNull()
  })
})
