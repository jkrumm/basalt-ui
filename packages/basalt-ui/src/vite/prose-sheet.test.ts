import { describe, expect, it } from 'bun:test'

import { withProseSheet } from './prose-sheet'

const APP = '/app/src/Post.tsx'

describe('withProseSheet', () => {
  it('appends the sheet to a module that imports Prose from basalt-ui/page', () => {
    const code = "import { Prose } from 'basalt-ui/page'\n"
    expect(withProseSheet(code, APP)).toBe(code + "\nimport 'basalt-ui/prose.css';\n")
  })

  it('appends the sheet for ArticleLayout, which renders Prose', () => {
    const code = "import { ArticleLayout } from 'basalt-ui/page'\n"
    expect(withProseSheet(code, APP)).toBe(code + "\nimport 'basalt-ui/prose.css';\n")
  })

  it('appends the sheet to a module that imports partView from basalt-ui/ai', () => {
    const code = "import { partView } from 'basalt-ui/ai'\n"
    expect(withProseSheet(code, APP)).toBe(code + "\nimport 'basalt-ui/prose.css';\n")
  })

  it('leaves a module that imports other ai parts alone', () => {
    expect(withProseSheet("import { Composer } from 'basalt-ui/ai'\n", APP)).toBeNull()
  })

  it('leaves an ai module without partView alone, even when it names Prose', () => {
    expect(
      withProseSheet("import { Composer } from 'basalt-ui/ai'\nconst label = 'Prose'\n", APP),
    ).toBeNull()
  })

  it('leaves a module that imports other page parts and no Prose alone', () => {
    expect(withProseSheet("import { Page } from 'basalt-ui/page'\n", APP)).toBeNull()
  })

  it('leaves a module that already imports the sheet alone', () => {
    const code = "import { Prose } from 'basalt-ui/page'\nimport 'basalt-ui/prose.css'\n"
    expect(withProseSheet(code, APP)).toBeNull()
  })

  it('leaves node_modules and non-script files alone', () => {
    const code = "import { Prose } from 'basalt-ui/page'\n"
    expect(withProseSheet(code, '/app/node_modules/x/index.tsx')).toBeNull()
    expect(withProseSheet(code, '/app/src/styles.css')).toBeNull()
  })
})
