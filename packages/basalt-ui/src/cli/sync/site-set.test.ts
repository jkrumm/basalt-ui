/**
 * The agent set a profile receives (`AGENT_SETS` in render.ts): a `site` root gets the tokens rule,
 * the site rule and the site skill, and no placed text cites a lint rule its preset turns off or a
 * skill it was not given.
 */
import { describe, expect, it } from 'bun:test'
import { resolve } from 'node:path'

import { checkRuleTags, loadSources } from '../../../scripts/check-rule-tags'
import type { Manifest, Profile } from '../manifest'
import { offLintIds, renderBlock, renderManaged, withoutOffTags } from './render'

const PKG = resolve(import.meta.dir, '../../..')

const manifest = (roots: Record<string, Profile>): Manifest => ({
  profile: Object.values(roots)[0] ?? 'app',
  version: '',
  roots,
  ejected: {},
  managed: {},
  deepRender: [],
  authoredContent: [],
  viewports: [],
  tokens: [],
  rest: {},
})

const APP_ONLY = [
  'basalt-app',
  'basalt-charts',
  'basalt-design',
  'basalt-page',
  'basalt-state',
  'basalt-ui',
]

describe('the agent set per profile', () => {
  const site = renderManaged(PKG, manifest({ '.': 'site' }))

  it('a site root gets the tokens rule, the site rule, the site and landing skills and the site reviewer, nothing else', () => {
    expect(site.map((u) => u.path)).toEqual([
      '.claude/agents/basalt-site-reviewer.md',
      '.claude/rules/basalt-site.md',
      '.claude/rules/basalt-tokens.md',
      '.claude/skills/basalt-landing/references/brief.md',
      '.claude/skills/basalt-landing/references/concept.md',
      '.claude/skills/basalt-landing/references/copy.md',
      '.claude/skills/basalt-landing/references/critique.md',
      '.claude/skills/basalt-landing/references/patterns.md',
      '.claude/skills/basalt-landing/SKILL.md',
      '.claude/skills/basalt-site/references/article.md',
      '.claude/skills/basalt-site/references/content.md',
      '.claude/skills/basalt-site/references/docs.md',
      '.claude/skills/basalt-site/SKILL.md',
    ])
  })

  it('an OpenCode-only site root gets the landing skill in .agents/skills, its description portable', () => {
    const units = renderManaged(PKG, { ...manifest({ '.': 'site' }), harnesses: ['opencode'] })
    const skill = units.find((u) => u.path === '.agents/skills/basalt-landing/SKILL.md')
    expect(skill?.content).toMatch(
      /^---\nname: basalt-landing\ndescription: ".*Not for an article/m,
    )
    expect(skill?.content).not.toContain('when_to_use:')
    expect(units.map((u) => u.path)).toContain(
      '.agents/skills/basalt-landing/references/critique.md',
    )
    expect(units.some((u) => u.path.startsWith('.claude/'))).toBe(false)
  })

  it('an app root gets every file but the site ones', () => {
    const paths = renderManaged(PKG, manifest({ src: 'app' })).map((u) => u.path)
    expect(paths.some((p) => p.includes('basalt-site') || p.includes('basalt-landing'))).toBe(false)
    for (const name of APP_ONLY) expect(paths.some((p) => p.includes(`/${name}`))).toBe(true)
  })

  it('every tag a site root is placed resolves against the site preset and the published entries', () => {
    const all = loadSources()
    const off = offLintIds(PKG, 'site')
    expect(off.size).toBeGreaterThan(0)
    const sources = { ...all, lintIds: new Set([...all.lintIds].filter((id) => !off.has(id))) }
    for (const unit of site.filter((u) => u.path.startsWith('.claude/rules/'))) {
      expect({ path: unit.path, failures: checkRuleTags(unit.content, sources).failures }).toEqual({
        path: unit.path,
        failures: [],
      })
    }
  })

  it('no placed text or block cites an off lint id or a skill, rule or subagent the site was not given', () => {
    const off = offLintIds(PKG, 'site')
    const block = renderBlock(PKG, manifest({ '.': 'site' }), '3.0.0') ?? ''
    expect(block).toContain('basalt-site')
    for (const text of [...site.map((u) => u.content), block]) {
      for (const [, id] of text.matchAll(/\[lint:([a-z0-9-]+)\]/g))
        expect(off.has(id ?? '')).toBe(false)
      for (const name of [
        'basalt-app',
        'basalt-charts',
        'basalt-design',
        'basalt-design-reviewer',
      ]) {
        expect(text).not.toMatch(new RegExp(`\\b${name}(?![\\w-])`))
      }
      for (const name of ['basalt-page', 'basalt-state', 'basalt-ui', 'basalt-charts']) {
        expect(text).not.toContain(`${name}.md`)
      }
    }
  })

  it("the site block names the site reviewer, the app block the app reviewer's", () => {
    const block = renderBlock(PKG, manifest({ '.': 'site' }), '3.0.0') ?? ''
    expect(block).toContain('basalt-site-reviewer')
    expect(block).not.toContain('basalt-design-reviewer')
    const mixed = renderBlock(PKG, manifest({ site: 'site', src: 'app' }), '3.0.0') ?? ''
    expect(mixed).toContain('basalt-design-reviewer')
    expect(mixed).not.toContain('basalt-site-reviewer')
  })

  it('the site block alone names the order on a marketing path', () => {
    const block = renderBlock(PKG, manifest({ '.': 'site' }), '3.0.0') ?? ''
    expect(block).toContain("the owner's verdicts")
    expect(block).toContain('marketing')
    const mixed = renderBlock(PKG, manifest({ site: 'site', src: 'app' }), '3.0.0') ?? ''
    const app = renderBlock(PKG, manifest({ src: 'app' }), '3.0.0') ?? ''
    expect(mixed).not.toContain('marketing')
    expect(app).not.toContain('marketing')
  })

  it('a site install places the content rubric the reviewer reads, and no file names the app rubric', () => {
    const reviewer = site.find((u) => u.path.endsWith('basalt-site-reviewer.md'))
    expect(reviewer?.content).toContain('agent/reviewer/rubric-site.md')
    expect(reviewer?.content).not.toContain('agent/reviewer/rubric.md')
  })

  it('a mixed install names the site skills in its block, beside the app skills', () => {
    const block = renderBlock(PKG, manifest({ site: 'site', src: 'app' }), '3.0.0') ?? ''
    expect(block).toContain('`/basalt-site`')
    expect(block).toContain('`/basalt-landing`')
    expect(block).toContain('`/basalt-design`')
    const appOnly = renderBlock(PKG, manifest({ src: 'app' }), '3.0.0') ?? ''
    expect(appOnly).not.toContain('basalt-site')
  })

  it('a mixed install keys each rule on the roots that receive it', () => {
    const units = renderManaged(PKG, manifest({ site: 'site', src: 'app' }))
    const rule = (name: string): string =>
      units.find((u) => u.path === `.claude/rules/${name}.md`)?.content ?? ''
    expect(rule('basalt-site')).toContain("paths:\n  - 'site/**'\n---")
    expect(rule('basalt-page')).toContain("paths:\n  - 'src/**'\n---")
    expect(rule('basalt-tokens')).toContain("  - 'site/**'\n  - 'src/**'\n")
    expect(rule('basalt-tokens')).toContain('[lint:app-spacing]')
  })
})

describe('the AGENTS block is short and a repo configures it', () => {
  const claude = (profile: Profile, roots: Record<string, Profile>): Manifest => ({
    ...manifest(roots),
    profile,
    harnesses: ['claude-code'],
  })
  const blocks = {
    app: claude('app', { src: 'app' }),
    site: claude('site', { '.': 'site' }),
    mixed: claude('app', { site: 'site', src: 'app' }),
    tokens: claude('tokens', { src: 'tokens' }),
  }

  it('is under 1.5 kB for every profile', () => {
    for (const [name, m] of Object.entries(blocks)) {
      const block = renderBlock(PKG, m, '3.0.0') ?? ''
      expect([name, Buffer.byteLength(block) < 1500]).toEqual([name, true])
    }
  })

  it('names the design record where `design` puts it, and the default where it does not', () => {
    const at = renderBlock(PKG, { ...blocks.app, design: 'apps/console/DESIGN.md' }, '3.0.0') ?? ''
    expect(at).toContain('Edit `apps/console/DESIGN.md`')
    expect(at).toContain('`apps/console/DESIGN.md` > the `basalt-*` rules')
    expect(at).not.toContain('`DESIGN.md`')
    expect(renderBlock(PKG, blocks.app, '3.0.0')).toContain('Edit `DESIGN.md`')
  })

  it('says where a defect goes, and `report` replaces that sentence', () => {
    const stock = renderBlock(PKG, blocks.app, '3.0.0') ?? ''
    expect(stock).toContain('bugs.url')
    expect(stock).not.toMatch(/drafted|they decide/)
    const own = renderBlock(
      PKG,
      { ...blocks.app, report: 'file it with `factory signal file`.' },
      '3.0.0',
    )
    expect(own).toContain(
      '**A defect in basalt-ui:** file it with `factory signal file`. Never patch',
    )
    expect(own).not.toContain('bugs.url')
  })
})

describe('withoutOffTags', () => {
  it('drops an off tag, and a bullet left with none', () => {
    const text = [
      '# R',
      '',
      '- Kept. [lint:a] [lint:b]',
      '- Gone, wrapped',
      '  over two lines. [lint:b]',
      '- Typed. [type:T]',
      '',
    ].join('\n')
    expect(withoutOffTags(text, new Set(['b']))).toBe(
      ['# R', '', '- Kept. [lint:a]', '- Typed. [type:T]', ''].join('\n'),
    )
  })
})
