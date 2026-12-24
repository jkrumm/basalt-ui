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
      steps: Record<string, { make: string; dockerfile?: string; carry?: string[] }>
    }
    expect(Object.keys(project.steps).toSorted()).toEqual([
      'astro-matrix',
      'build',
      'gates',
      'layout-fast',
      'pack',
      'playground-builds',
      'quality-matrix',
      'static',
      'unit',
      'unit-fast',
    ])
    for (const [name, step] of Object.entries(project.steps)) {
      expect(step.dockerfile).toBe('tools/step-image/Dockerfile')
      // build makes the package itself and returns what it writes: it carries none
      if (name !== 'build') expect(step.carry).toContain('packages/basalt-ui/dist')
    }
  })

  test('each declared step names the slot the Makefile takes', () => {
    const makefile = read('Makefile')
    const { steps } = Bun.YAML.parse(read('project.yaml')) as { steps: Record<string, unknown> }
    for (const name of Object.keys(steps)) expect(makefile).toContain(`$(call slot,${name})`)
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
