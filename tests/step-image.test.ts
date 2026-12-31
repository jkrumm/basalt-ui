import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dir, '..')
const read = (path: string): string => readFileSync(join(root, path), 'utf8')

describe('the step image', () => {
  const dockerfile = read('tools/step-image/Dockerfile')

  test("its Node is the repo's .nvmrc", () => {
    const node = /^ARG NODE=(\S+)$/m.exec(dockerfile)?.[1]
    expect(node).toBe(read('.nvmrc').trim())
  })

  test("its headless shell is the one package.json's playwright-core launches", () => {
    const pinned = /^ARG PLAYWRIGHT=(\S+)$/m.exec(dockerfile)?.[1]
    const manifest = JSON.parse(read('package.json')) as { devDependencies: Record<string, string> }
    expect(pinned).toBe(manifest.devDependencies['playwright-core'])
  })

  test('it installs jq, which scripts/release.sh runs under the release tests', () => {
    expect(dockerfile).toMatch(/apt-get install [^\n]* jq /)
  })

  test('project.yaml points every declared step at it, each with the built package', () => {
    const project = Bun.YAML.parse(read('project.yaml')) as {
      steps: {
        defaults: { image: string; platforms: string[] }
        [name: string]: {
          make?: string
          image?: string
          dockerfile?: string
          carry?: string[]
          native?: boolean
          where?: string
        }
      }
    }
    const { defaults, ...steps } = project.steps
    expect(defaults.image).toBe('tools/step-image/Dockerfile')
    expect(defaults.platforms).toEqual(['linux/amd64', 'linux/arm64'])
    expect(Object.keys(steps).toSorted()).toEqual([
      'astro-bytes',
      'astro-matrix',
      'build',
      'gates',
      'layout-fast',
      'pack',
      'playground-builds',
      'quality-matrix',
      'site-bytes',
      'static',
      'tauri-headless',
      'unit',
      'unit-fast',
    ])
    for (const [name, step] of Object.entries(steps)) {
      // no step swaps the image for another
      expect(step?.image ?? step?.dockerfile).toBeUndefined()
      // build makes the package itself and returns what it writes, and a step that stays on the mini travels nowhere: neither carries it
      if (name !== 'build' && step?.where !== 'mini')
        expect(step?.carry).toContain('packages/basalt-ui/dist')
    }
  })

  test('each declared step names the slot the Makefile takes', () => {
    const makefile = read('Makefile')
    const { steps } = Bun.YAML.parse(read('project.yaml')) as { steps: Record<string, unknown> }
    for (const name of Object.keys(steps).filter((key) => key !== 'defaults'))
      // `static` is taken by scripts/static-steps.sh, which names its slot there (off the mini, no Makefile slot)
      if (name === 'static')
        expect(read('scripts/static-steps.sh')).toContain('--name "basalt-ui static"')
      else expect(makefile).toContain(`$(call slot,${name})`)
  })

  test('no download names one architecture, so an arm64 host builds it natively', () => {
    const downloads = dockerfile.split('\n').filter((line) => line.includes('https://'))
    expect(downloads).toHaveLength(3)
    for (const line of downloads) expect(line).not.toMatch(/x64|x86_64|amd64|aarch64|arm64/)
  })

  test('the browsers directory is writable by any user, in the RUN that installs them', () => {
    const installs = dockerfile
      .split(/^RUN /m)
      .find((run) => run.includes('install --with-deps webkit'))
    expect(installs).toMatch(/chmod -R a\+rwX \/opt\/ms-playwright/)
  })

  test('it has no build context to copy from', () => {
    expect(dockerfile).not.toMatch(/^(COPY|ADD)\b/m)
  })
})
