/**
 * `check-coverage` — the 7 assertions (SURFACES consistency + the agent-layer shape and line
 * budgets).
 *
 * A repo-internal script, not a shipped CLI subcommand — nothing outside this repo's own tooling
 * ever invoked `basalt-ui check-coverage`, and every assertion below reads paths relative to THIS
 * package root, never a consumer's. Moved out of `src/cli/index.ts` (C2) to shrink the published
 * CLI's surface to what a consumer actually runs.
 *
 * What a rule file claims it is enforced by lives in the file itself since v3: every bullet ends in
 * `[lint:<id>]` or `[type:<name>]` or sits under `not guarded:`, and `check-rule-tags.ts` holds
 * that (called from `check-agent-doc-drift.ts`). The 2.x generated `<!-- basalt:coverage -->`
 * header projected `SURFACES` doctrine onto six rule files; it cannot hold for six files named by
 * the v3 tree, so it is retired.
 *
 * Usage: bun scripts/check-coverage.ts [--check]
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { AGENT_NAMES, SKILL_NAMES, SURFACES } from '../src/surfaces'
import type { DoctrineSpec, SurfaceSpec } from '../src/surfaces'
import { subpathFamilies } from './export-keys'

const PKG_ROOT = join(import.meta.dir, '..')

/**
 * The shipped rule files, the v3 tree (skills-agent-layer concept section 4.2). `agent/rules/`
 * lists exactly these; the SURFACES `rule` field still names the 2.x six and no longer drives it.
 */
export const SHIPPED_RULES: readonly string[] = [
  'basalt-tokens',
  'basalt-ui',
  'basalt-page',
  'basalt-state',
  'basalt-charts',
  'basalt-tauri',
]

/** The rule a `site` root takes beside `basalt-tokens`; an app session never loads it. */
export const SITE_RULES: readonly string[] = ['basalt-site']

/** The app rule files together, never more (every session loads them: concept section 6). */
export const RULES_TOTAL_BUDGET = 277 // + the explicit `paths:` lists, page, state and charts (loop-cut-rules-marketing); the waiver-needs-mark bullet (Issue 8048); the no-eyebrow bullet (Issue 7215); the native-title bullet (Issue 6145); the gradient-text, emoji-chrome and inert-control bullets (Issue 4794); + the upstream:<id> bullet (Issue 4792); + basalt-ui.md's `paths:` scope (rc-agents), + the figures and words rules less the line they replace (Issue 3946)

/** The skill for a page that sells: a site install places it, and both layer totals count it. */
export const LANDING_SKILL = 'agent/skills/basalt-landing/SKILL.md'

/**
 * A `site` install's whole layer: the tokens and site rules, the two site skills and the site block
 * (`placesAgentFile` in src/cli/sync/render.ts decides the set).
 */
export const SITE_LAYER_FILES: readonly string[] = [
  'agent/rules/basalt-tokens.md',
  'agent/rules/basalt-site.md',
  'agent/skills/basalt-site/SKILL.md',
  LANDING_SKILL,
  'agent/templates/AGENTS-block.site.md.tpl',
]
export const SITE_LAYER_TOTAL_BUDGET = 171 // + the landing skill's whole-page arms: identity and section-crop steps, 2 lines (Issue 9088); + the outside-code line (loop-lib-licence); + the owner's marks step of the site skill (plan row marks-agent-bui, Issue 8658); the class-prefix step of the site skill (Issue 8601); the landing skill rewritten around the owner's shelf (loop-cut-skill), 26 lines; the landing skill's two Never lines (rock-lay-rules-b); the no-eyebrow bullet (Issue 7215); the site-copy bullet (Issue 7179); the gradient-text bullet (Issue 4794); tokens 45, site rule 37, skill 43, block 15; + the basalt-landing skill, 46 lines (land-skill-landing)

// ──────────────────────────────────────────────────────────────────────────────
// check-coverage — 7-assertion coverage gate
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Per-file line budgets for the shipped agent layer, set to the landed values.
 *
 * A budget, not a guideline: the rules load into every session, so the numbers are the bar the
 * spec argued and live beside the gate that reads them rather than in prose.
 */
export const AGENT_LINE_BUDGETS: Readonly<Record<string, number>> = {
  'agent/rules/basalt-tokens.md': 45,
  'agent/rules/basalt-ui.md': 50, // + waiver-needs-mark (Issue 8048); + native-title (Issue 6145); + emoji-chrome and inert-control (Issue 4794); + the upstream:<id> bullet (Issue 4792); + its `paths:` scope (rc-agents), + format-home and label-literal (Issue 3946)
  'agent/rules/basalt-page.md': 64, // + the explicit `paths:` list (loop-cut-rules-marketing)
  'agent/rules/basalt-state.md': 49, // + the explicit `paths:` list (loop-cut-rules-marketing)
  'agent/rules/basalt-charts.md': 44, // the raw `Intl` line is format-home's now (Issue 3946); + the explicit `paths:` list and the marketing islands item (loop-cut-rules-marketing)
  'agent/skills/basalt-app/SKILL.md': 85, // + the docs and parts row
  'agent/skills/basalt-design/SKILL.md': 51, // + which surface; a map of short lines; AGENT_BYTE_BUDGETS is the bar that binds; + the command-feedback row (Issue 4549)
  'agent/skills/basalt-charts/SKILL.md': 25,
  'agent/templates/AGENTS-block.md.tpl': 17, // about 1.5 kB rendered; imports nothing; names every skill and, through {{RULES_AT}}, where the rules are; + the feedback and icons paragraph (Issue 4549)
  'agent/templates/AGENTS-block.tokens.md.tpl': 11, // the tokens-profile variant
  'agent/rules/basalt-site.md': 37, // + no-eyebrow (Issue 7215); + site-copy (Issue 7179); + format-home (Issue 3946)
  'agent/rules/basalt-tauri.md': 25, // the desktop shell law, path-scoped to src-tauri (Issue 13814)
  'agent/skills/basalt-site/SKILL.md': 45, // + the owner's marks step of Verify (marks-agent-bui, Issue 8658); + the class-prefix and bespoke step (Issue 8601)
  'agent/skills/basalt-landing/SKILL.md': 29, // + the identity and section-crop steps: arms build whole pages (Issue 9088); + the outside-code line (loop-lib-licence); rewritten around the owner's shelf, three variants and the note table (loop-cut-skill); was the five phases of a page that sells (land-skill-landing); + the two Never lines on the owner's pass and the lab rules (rock-lay-rules-b)
  'agent/templates/AGENTS-block.site.md.tpl': 15, // the site-profile variant: names the site set only, rules through {{RULES_AT}}
  // Outside the layer total: a subagent loads only when invoked, not into every session.
  'agent/reviewer/basalt-site-reviewer.md': 30, // the thin wrapper for a site; agent/reviewer/rubric-site.md carries the items; + the landing routes' rubric (Issue 6848); + findings only, the stop rule and the verdicts (loop-cut-reviewers)
  'agent/reviewer/basalt-design-reviewer.md': 34, // + the page plan and the record; the thin wrapper; agent/reviewer/rubric.md carries the items; + findings only, the stop rule and the verdicts (loop-cut-reviewers)
  'agent/templates/DESIGN.md.tpl': 43, // + the angle fields, References and the verdicts pointer (loop-cut-identity)
}

/**
 * A skill body is budgeted in bytes as well. A line budget alone is met by long lines:
 * `basalt-design/SKILL.md` held 22 KB on 32 lines. 8,000 bytes is the bar for a body; `basalt-app`
 * sits at its landed value until it is split.
 */
export const AGENT_BYTE_BUDGETS: Readonly<Record<string, number>> = {
  'agent/skills/basalt-app/SKILL.md': 10_359, // + the gate reference (Issue 4913);  + the docs and parts verbs (reach-guidance); setup and migration moved to references/setup.md and references/migrate.md
  'agent/skills/basalt-design/SKILL.md': 7_994, // + a signed-in app's own shot command and the round's verdict line (Issue 6504); + the data lines, the ladder, which surface and the plan the reviewer reads (reach-guidance); + the command-feedback row (Issue 4549); + the growth line (Issue 4981)
  'agent/skills/basalt-charts/SKILL.md': 7_987, // + Waterfall, RangeNavigator and the advanced pointer (Issue 3300); under the 8,000 bar
  'agent/templates/AGENTS-block.md.tpl': 1_099, // the rule list, skill descriptions and reviewer purpose are the shipped files' own; + the feedback and icons paragraph (Issue 4549); + the waiver pointer to the basalt-ui rule (Issue 4947); + the order on a marketing path, paid in part by two headers (Issue 8601)
  'agent/skills/basalt-site/SKILL.md': 4_796, // + the idle rule of Add an island (Issue 11119); + the owner's marks step of Verify (marks-agent-bui, Issue 8658); + the article reference pointer; + the class-prefix and bespoke step (Issue 8601)
  'agent/skills/basalt-landing/SKILL.md': 4_238, // + the identity and section-crop steps, the four-tour line: arms build whole pages (Issue 9088); + the outside-code line (loop-lib-licence), part of it paid by trimming repeats; + the owner's marks in item 1 (marks-agent-bui, Issue 8658); rewritten around the owner's shelf, three variants and the note table (loop-cut-skill); was the five phases and their artifacts, under the 6 kB the row set (land-skill-landing); + seeded data, the live picture, the floor and the owner's pass (rock-lay-rules-b)
  'agent/templates/AGENTS-block.site.md.tpl': 1_007, // + the waiver condition, self-contained: a site install holds no basalt-ui rule (Issue 4947); + the basalt-landing skill in Precedence and Installed (land-skill-landing); + the order on a marketing path (Issue 8601)
  'agent/reviewer/rubric-site.md': 10_901, // + coveredText and leavingTile among the measured fields (loop-check-detect); the content rubric: a site's article, section and block (rc-t3-shot); + a part's own labels are no prose (Issue 6391); + which routes the landing rubric takes (Issue 6848); + the one-frame code block, the filler shapes and the landing-only round (rock-lay-rules); + findings only, the stop rule and the verdicts (loop-cut-reviewers); + controlOverlaps among the measured fields (Issue 9456)
  'agent/reviewer/rubric.md': 22_579, // + picture over text and content leaving its tile, measured (loop-check-detect); + a blanked tick is not a defect under a focused chip (Issue 6708); + the page plan as input and the seam defects (reach-guidance); + the figure ladder, control radius and header-state accent (reach-fix-frame-checks); + the phone row name (Issue 4297); + the plan's fixed content (Issue 4981); + the shipped parts' own drawing: default loading bars, held table body, nav badges, one-line stat error (Issue 4948); + findings only, the stop rule and the verdicts (loop-cut-reviewers); + controlOverlaps in Craft 6 (Issue 9456)
}

/**
 * Every skill reference at its landed size: a page build reads the references its route names, so a
 * reference grows only by losing a line elsewhere. A reference with no row here fails, so a new one is
 * sized on purpose. `parts.md` is generated from the docs and grows with the parts, so it has none.
 */
export const REFERENCE_BYTE_BUDGETS: Readonly<Record<string, number>> = {
  'agent/skills/basalt-app/references/gate.md': 5_381, // a sign-in redirect or an in-place lock, its pages lane and its frames (Issue 4913)
  'agent/skills/basalt-app/references/live.md': 9_553, // + the once-a-minute limit for unreadable frames (Issue 13106); + the hidden tab and the pushed class's background flag (Issue 10994); + the binding on the provider; + sourceAt and the data age on the refresh button (Issue 6503)
  'agent/skills/basalt-app/references/migrate.md': 18_213, // + a sibling's reviewer and root links (Issue 4791); reach-guidance wording; + the order for a 2.x install (Issue 3756); + the classes that emit nothing (Issue 4411); + a sibling's root lint and edit-hook notes (Issue 4912); + the sibling cutover as exact commands (Issue 4985)
  'agent/skills/basalt-app/references/setup.md': 11_649, // + the gate pointers (Issue 4913);  + the Root links step and the Series table's Key forms (Issue 4791); the setup playbook: one heading per doctor step, the 2.x leftovers included (Issue 3756), the `check` script step (Issue 3883), the Translations step (Issue 3946), what `init --locales` wires (Issue 4306); + what init removes, the one lint pass, the formatter and the test lane (Issue 4309); + the sibling declaration for an app in a plain folder (Issue 4438); + the oxfmt.config.ts and Makefile-gate cases of init (Issue 4410); + the CI base-ref fetch (Issue 4426); + the partialLocales exception (Issue 4416); + the adoption baseline (Issue 4417); + `tokens:css --pick` for a standalone document (Issue 4414); + bridge.css (Issue 4411); + the npm install order over create-vite's oxlint (Issue 7462); + the bridge.css order after shadcn/tailwind.css, one sentence (Issue 12752)
  'agent/skills/basalt-app/references/performance.md': 4_271, // + the limits, each measured or stated (reach-guidance); + read every handle with useControl (Issue 3930)
  'agent/skills/basalt-app/references/recipes.md': 9_490, // + work-a-queue (Issue 11875); + unit-bars (Issue 9423); + context-meter and horizon (Issue 8919); + area-fill and entry-sweep (Issue 8890); + stacked-scales (Issue 7464); + dated-axis (Issue 5795); + localise-app (reach-i18n-labels); + six wiring recipes (reach-guidance); + the six chart-series recipes (Issue 3615); + window-key, the removed export as a recipe; + candlestick (Issue 3788); + media-card and media-rail (Issue 4926)
  'agent/skills/basalt-app/references/testing.md': 4_300, // + the gated pages lane (Issue 4913);  + the two test lanes and the kit by name (reach-guidance); + a route that throws at load (Issue 4057); + init seeds the pages lane (Issue 4309); + the vitest lane (Issue 7462)
  'agent/skills/basalt-site/references/article.md': 1_936, // what an article says: topic, title, argument, figures, the article parts, rhythm, the closing action (rock-cont-skill)
  'agent/skills/basalt-site/references/content.md': 2_172, // the recipes past the stock page types: notes, tags, projects, about, feed, share image, an inline SVG (rc-t3-site-content); - the landing section, moved to basalt-landing patterns.md (land-skill-landing)
  'agent/skills/basalt-site/references/docs.md': 1_352, // the docs page type: a docs collection, one route over siteDocsNav, the search addition (rock-roof-docs-b)
  'agent/skills/basalt-charts/references/advanced.md': 5_349, // + the slot axis and values on the marks (Issue 12653); + the stacked-scales pointer for a third scale (Issue 7464); + the ramp from the series file, the line extent and naming (Issue 4313); + useControl (Issue 3930); y2, colorBy, events, extremes, the rich tooltip, Waterfall, RangeNavigator (Issue 3300); dense data (Issue 3788)
  'agent/skills/basalt-charts/references/custom-marks.md': 3_881, // + the custom series (Issue 3615)
  'agent/skills/basalt-charts/references/linked-parts.md': 7_448, // + the sparkline's held run (Issue 4313); + small marks (Issue 3614); + the focus hook before the query settles (Issue 4057)
  'agent/skills/basalt-design/references/ai.md': 7_500, // + Conversation (Issue 11860)
  'agent/skills/basalt-design/references/anti-defaults.md': 7_382, // + the ladder check (reach-guidance); + the shipped-label note on mono (Issue 4981); + the ink-fall exception (Issue 9597)
  'agent/skills/basalt-design/references/cards.md': 8_999, // card words: an empty slot over a repeat (reach-guidance); + one head and typed regions (Issue 3650); + the phone row name (Issue 4297); + a card's own control in its head (Issue 7366)
  'agent/skills/basalt-design/references/chart-color.md': 3_847, // + small marks (Issue 3614); + color separates, a lone series is neutral (Issue 7365); + the muted series colors (fold-tok-series)
  'agent/skills/basalt-design/references/chart-form.md': 4_746, // its chooser moved to the form table (reach-guidance); + small marks (Issue 3614)
  'agent/skills/basalt-design/references/chart-honest.md': 3_596,
  'agent/skills/basalt-design/references/chart-labels.md': 4_103, // + small marks (Issue 3614)
  'agent/skills/basalt-design/references/chart-view.md': 5_322, // + the phone inset, bleed and end labels (Issue 3211)
  'agent/skills/basalt-design/references/charts.md': 1_642, // + the form table pointer (reach-guidance)
  'agent/skills/basalt-design/references/concept.md': 7_798, // + which surface (reach-guidance); + the Inset as the second level and the card-kit ladder (Issue 3650); + the fixed-content section (Issue 4981); + fill="last" (Issue 5697)
  'agent/skills/basalt-design/references/controls.md': 4_400, // + toggleSlot (Issue 7571); + a disabled option with a reason, `when` and the exported `globalControls` (Issue 7461); // + declared kinds, the one-off binding, counted tabs and tiles and the date stepper (Issue 3745); + toolbar fields and the stepper clock (Issue 4030); + the command home (Issue 4446)
  'agent/skills/basalt-design/references/copy.md': 6_981, // + how to read the fact count (Issue 4057)
  'agent/skills/basalt-design/references/encoding.md': 13_077, // + the six data lines and the one form table over nine relationships, in place of five choosers (reach-guidance); + small marks (Issue 3614)
  'agent/skills/basalt-design/references/forms.md': 11_000, // + the field binding and createAppForm (Issue 3745)
  'agent/skills/basalt-design/references/motion.md': 6_723, // + which popups portal and which draw in the top layer (Issue 12543); + the data-motion subtree, the attribute that collapses tokens under a subtree (Issue 4835); + that it stills every animation, and where it does not reach (Issue 5436)
  'agent/skills/basalt-design/references/phone.md': 3_438, // + the phone row name (Issue 4297)
  'agent/skills/basalt-design/references/state.md': 2_856, // + the decision list of the four homes and the synced status, sign-out and migrate lines (Issue 3489)
  'agent/skills/basalt-design/references/states.md': 5_145, // + the forced empty of an object result (Issue 4057)
  'agent/skills/basalt-design/references/table.md': 19_565, // + a column that starts hidden (Issue 6157); + the cell seam on the ladder (reach-guidance); + small marks (Issue 3614); + tree, grouped table or rail (Issue 3826); + columns that follow a control (Issue 4057); + the phone row name (Issue 4297); + a status column's definitions (Issue 7465); + the phone columns rule for rows with two or more figures (Issue 9453)
  'agent/skills/basalt-design/references/gaps.md': 8_872, // + the document viewer, the speaker turn list and wikilinks (Issue 6504); + the dated axis under own cards (Issue 5795); the known gaps and their fallbacks (reach-guidance); + the head popover and tile counts (Issue 4030); + the media rail (Issue 4926)
  'agent/skills/basalt-design/references/ladder.md': 7_394, // the ladder, each step with its guard (reach-guidance)
}

/** Generated references, outside {@link REFERENCE_BYTE_BUDGETS}. */
export const GENERATED_REFERENCES: ReadonlySet<string> = new Set([
  'agent/skills/basalt-design/references/parts.md',
])

/**
 * The whole-layer bar — rules + skills + the AGENTS block together, since a per-file budget alone
 * can be satisfied by adding a sixth rule file or a fourth skill. The seeded `DESIGN.md.tpl` is
 * the consumer's own file after `init`, so it is outside the sum.
 */
export const AGENT_LAYER_TOTAL_BUDGET = 484 // + the basalt-tauri rule, 25 lines (Issue 13814); + the landing skill's identity and section-crop steps, 2 lines (Issue 9088); + the outside-code line (loop-lib-licence); the landing skill rewritten (loop-cut-skill), 26 lines; + the explicit `paths:` lists (loop-cut-rules-marketing); the waiver-needs-mark bullet (Issue 8048); the landing skill's two Never lines (rock-lay-rules-b); the native-title bullet (Issue 6145); three lint-id bullets (Issue 4794); rules 237, skills 161, block 17; + the basalt-landing skill, 46 lines (land-skill-landing)

/**
 * Assert the invariants below against the live SURFACES + the shipped agent layer.
 * Returns 0 when all pass; 1 when any fail (console.error each failure). Every assertion always runs,
 * so the `--check` of the Makefile's call changes nothing.
 *
 * Seven assertions (the numbers 2–10 stay stable; 1, 9 and 11 covered the retired text-lane guard and
 * the retired 2.x lint plugin):
 *  2. `agent/rules/` lists exactly the five {@link SHIPPED_RULES} files, totalling at most
 *     {@link RULES_TOTAL_BUDGET} lines.
 *  3. Every doctrine skill (deduped) maps to agent/skills/{skill}/SKILL.md on disk.
 *  4. Every non-#, non-'.' JS-subpath SURFACES key has a package.json exports entry.
 *  5. Every real package.json exports key has a SURFACES entry.
 *  6. Every surface with non-empty forbiddenImports has a globs field.
 *  8. Every doctrine optionalPeers entry exists in peerDependencies AND peerDependenciesMeta.
 * 10. Every shipped agent-layer file is inside its line budget, every skill body inside its byte budget, and rules + skills + the AGENTS block are inside the
 *     whole-layer total (`AGENT_LINE_BUDGETS` / `AGENT_LAYER_TOTAL_BUDGET`). *
 * Tooling surfaces are exempt from assertions 2–3 by the discriminant.
 * Synthetic #-keys participate in assertion 2 but feed assertion 3 only
 * via the deduped skill union (no independent per-#-surface skill row).
 */
export function checkCoverage(pkgRoot: string = PKG_ROOT): number {
  const failures: string[] = []

  const allSpecs = Object.entries(SURFACES) as [string, SurfaceSpec][]
  const doctrineSpecs = (Object.values(SURFACES) as SurfaceSpec[]).filter(
    (s): s is DoctrineSpec => s.kind === 'doctrine',
  )

  // ── Assertion 2: agent/rules/ lists exactly the six shipped rule files, inside the total ──
  const rulesDir = resolve(pkgRoot, 'agent/rules')
  const onDisk = existsSync(rulesDir) ? readdirSync(rulesDir).toSorted() : []
  const wanted = [...SHIPPED_RULES, ...SITE_RULES].map((rule) => `${rule}.md`).toSorted()
  for (const name of wanted.filter((n) => !onDisk.includes(n))) {
    failures.push(`Missing rule file: agent/rules/${name}`)
  }
  for (const name of onDisk.filter((n) => !wanted.includes(n))) {
    failures.push(
      `Unexpected file in agent/rules/: ${name} (the shipped tree is the six app rules and the site rule)`,
    )
  }
  const rulesTotal = onDisk
    .filter((n) => n.endsWith('.md') && !SITE_RULES.includes(n.replace(/\.md$/, '')))
    .reduce((sum, n) => sum + readFileSync(resolve(rulesDir, n), 'utf8').split('\n').length - 1, 0)
  if (rulesTotal > RULES_TOTAL_BUDGET) {
    failures.push(
      `agent/rules: ${rulesTotal} lines total exceeds the ${RULES_TOTAL_BUDGET}-line budget`,
    )
  }

  // ── Assertion 3: every doctrine skill (deduped) → agent/skills/{skill}/SKILL.md ──
  for (const skill of SKILL_NAMES) {
    const skillPath = resolve(pkgRoot, `agent/skills/${skill}/SKILL.md`)
    if (!existsSync(skillPath)) {
      failures.push(
        `Missing skill file: agent/skills/${skill}/SKILL.md (derived from SURFACES doctrine skills)`,
      )
    }
  }

  // ── Assertion 4: subpath-export-coverage ────────────────────────────────────
  let pkgExports: Set<string> = new Set()
  try {
    const consumerPkgPath = resolve(pkgRoot, 'package.json')
    const consumerPkg = JSON.parse(readFileSync(consumerPkgPath, 'utf8')) as {
      exports?: Record<string, unknown>
    }
    pkgExports = new Set(subpathFamilies(consumerPkg.exports ?? {}))
  } catch {
    failures.push(`Cannot read package.json at ${pkgRoot}`)
  }

  for (const key of Object.keys(SURFACES)) {
    if (key.startsWith('#') || key === '.') continue
    if (!pkgExports.has(key)) {
      failures.push(
        `SURFACES key '${key}' is a JS subpath but has no entry in package.json exports`,
      )
    }
  }

  // ── Assertion 5: every real package.json exports key has a SURFACES entry ────
  for (const exportKey of pkgExports) {
    if (exportKey === '.' || exportKey === './package.json' || exportKey.startsWith('./configs/'))
      continue
    if (!Object.hasOwn(SURFACES, exportKey)) {
      failures.push(`package.json exports key '${exportKey}' has no matching SURFACES entry`)
    }
  }

  // ── Assertion 6: every surface with non-empty forbiddenImports has a globs field ──
  for (const [key, spec] of allSpecs) {
    if (spec.forbiddenImports.length === 0) continue
    if (!('globs' in spec) || spec.globs === undefined) {
      failures.push(
        `SURFACES['${key}'] has non-empty forbiddenImports but no globs field (required for oxlint emission)`,
      )
    }
  }

  // ── Assertion 8: every doctrine optionalPeers entry → peerDependencies + peerDependenciesMeta ──
  let peerDependencies: Record<string, string> = {}
  let peerDependenciesMeta: Record<string, { optional?: boolean }> = {}
  try {
    const frameworkPkg = JSON.parse(readFileSync(resolve(pkgRoot, 'package.json'), 'utf8')) as {
      peerDependencies?: Record<string, string>
      peerDependenciesMeta?: Record<string, { optional?: boolean }>
    }
    peerDependencies = frameworkPkg.peerDependencies ?? {}
    peerDependenciesMeta = frameworkPkg.peerDependenciesMeta ?? {}
  } catch {
    failures.push(`Cannot read package.json peerDependencies at ${pkgRoot}`)
  }

  for (const spec of doctrineSpecs) {
    for (const peer of spec.optionalPeers ?? []) {
      if (!(peer in peerDependencies)) {
        failures.push(
          `SURFACES doctrine optionalPeer '${peer}' is not listed in package.json peerDependencies`,
        )
      }
      if (peerDependenciesMeta[peer]?.optional !== true) {
        failures.push(
          `SURFACES doctrine optionalPeer '${peer}' is not marked optional in package.json peerDependenciesMeta`,
        )
      }
    }
  }

  // ── Assertion 10: the agent layer stays inside its line budgets ─────────────
  for (const [rel, budget] of Object.entries(AGENT_LINE_BUDGETS)) {
    const abs = resolve(pkgRoot, rel)
    if (!existsSync(abs)) continue // assertions 2/3 already report a missing rule or skill
    const lines = readFileSync(abs, 'utf8').split('\n').length - 1
    if (lines > budget) failures.push(`${rel}: ${lines} lines exceeds its ${budget}-line budget`)
  }
  for (const [rel, budget] of Object.entries(AGENT_BYTE_BUDGETS)) {
    const abs = resolve(pkgRoot, rel)
    if (!existsSync(abs)) continue
    const bytes = Buffer.byteLength(readFileSync(abs, 'utf8'))
    if (bytes > budget) failures.push(`${rel}: ${bytes} bytes exceeds its ${budget}-byte budget`)
  }
  const skillsDir = resolve(pkgRoot, 'agent/skills')
  const shippedSkills = existsSync(skillsDir)
    ? readdirSync(skillsDir).filter((n) => n.startsWith('basalt-'))
    : []
  for (const skill of shippedSkills) {
    const refDir = resolve(pkgRoot, `agent/skills/${skill}/references`)
    if (!existsSync(refDir)) continue
    for (const name of readdirSync(refDir).filter((n) => n.endsWith('.md'))) {
      const rel = `agent/skills/${skill}/references/${name}`
      if (GENERATED_REFERENCES.has(rel)) continue
      const budget = REFERENCE_BYTE_BUDGETS[rel]
      if (budget === undefined) {
        failures.push(
          `${rel}: no byte budget (add it to REFERENCE_BYTE_BUDGETS at its landed size)`,
        )
        continue
      }
      const bytes = Buffer.byteLength(readFileSync(resolve(refDir, name), 'utf8'))
      if (bytes > budget) failures.push(`${rel}: ${bytes} bytes exceeds its ${budget}-byte budget`)
    }
  }
  for (const name of AGENT_NAMES) {
    if (!existsSync(resolve(pkgRoot, `agent/reviewer/${name}.md`)))
      failures.push(`agent/reviewer/${name}.md: missing`)
  }
  // A missing rule or skill is already reported by assertions 2/3; the AGENTS block has no other
  // assertion, so its absence is reported here. The block imports nothing (an `@` import line)
  // and never names the file that would suppress it.
  const blockRel = 'agent/templates/AGENTS-block.md.tpl'
  for (const rel of [
    blockRel,
    'agent/templates/AGENTS-block.tokens.md.tpl',
    'agent/templates/AGENTS-block.site.md.tpl',
  ]) {
    const abs = resolve(pkgRoot, rel)
    if (!existsSync(abs)) {
      failures.push(`${rel}: missing`)
      continue
    }
    const text = readFileSync(abs, 'utf8')
    if (/^@\S/m.test(text)) failures.push(`${rel}: an @import line (the block imports nothing)`)
    if (/CLAUDE\.md/.test(text))
      failures.push(`${rel}: names CLAUDE.md (the block lives in AGENTS.md)`)
  }
  const layerFiles = [
    ...SHIPPED_RULES.map((rule) => `agent/rules/${rule}.md`),
    ...SKILL_NAMES.map((skill) => `agent/skills/${skill}/SKILL.md`),
    LANDING_SKILL,
    blockRel,
  ]
  const layerTotal = layerFiles.reduce((sum, rel) => {
    const abs = resolve(pkgRoot, rel)
    return existsSync(abs) ? sum + readFileSync(abs, 'utf8').split('\n').length - 1 : sum
  }, 0)
  if (layerTotal > AGENT_LAYER_TOTAL_BUDGET) {
    failures.push(
      `agent layer (rules + skills + AGENTS block): ${layerTotal} lines total exceeds the ` +
        `${AGENT_LAYER_TOTAL_BUDGET}-line budget`,
    )
  }
  const siteTotal = SITE_LAYER_FILES.reduce((sum, rel) => {
    const abs = resolve(pkgRoot, rel)
    return existsSync(abs) ? sum + readFileSync(abs, 'utf8').split('\n').length - 1 : sum
  }, 0)
  if (siteTotal > SITE_LAYER_TOTAL_BUDGET) {
    failures.push(
      `site agent layer: ${siteTotal} lines total exceeds the ${SITE_LAYER_TOTAL_BUDGET}-line budget`,
    )
  }

  // ── Report ──────────────────────────────────────────────────────────────────

  if (failures.length === 0) {
    console.log('✓ check-coverage: all 7 assertions pass.')
    return 0
  }

  console.error(`✖ check-coverage: ${failures.length} failure(s)`)
  for (const f of failures) {
    console.error(`  ${f}`)
  }
  return 1
}

if (import.meta.main) {
  process.exit(checkCoverage())
}
