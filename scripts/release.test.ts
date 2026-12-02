/**
 * `release.sh`'s pure rules, sourced (not run) so nothing is dispatched: the
 * version gate (pre-GA: only the owner-flagged 3.0.0; post-GA: non-major 3.x) and the
 * release-notes check; and the semantic-release plugin, `release-plugin.ts`.
 */
import { describe, expect, it } from 'bun:test'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { analyzeCommits, generateNotes, prepare } from './release-plugin.ts'

const script = join(import.meta.dirname, 'release.sh')

type Run = { exitCode: number; stdout: string; stderr: string }

/** Runs `body` after sourcing release.sh; values arrive as positional args, never interpolated. */
function run(body: string, ...args: string[]): Run {
  const result = Bun.spawnSync(
    ['bash', '-c', `source "$1"; shift; ${body}`, '_', script, ...args],
    {
      stdout: 'pipe',
      stderr: 'pipe',
    },
  )
  return {
    exitCode: result.exitCode,
    stdout: result.stdout.toString().trim(),
    stderr: result.stderr.toString(),
  }
}

/** version_gate <bump> <version> <ga_tag_exists> <ga_flag> */
const gate = (bump: string, version: string, gaTag: string, gaFlag: string): Run =>
  run('version_gate "$@"', bump, version, gaTag, gaFlag)

describe('version_gate — before GA (no v3.0.0 tag)', () => {
  it('accepts 3.0.0 as a major with the owner flag', () => {
    expect(gate('major', '3.0.0', '0', '1').exitCode).toBe(0)
  })

  it('refuses 3.0.0 without the flag, naming GA=1 and the owner', () => {
    const result = gate('major', '3.0.0', '0', '0')
    expect(result.exitCode).toBe(1)
    expect(result.stderr).toContain('GA=1')
    expect(result.stderr).toContain("owner's go")
  })

  it.each<[string, string]>([
    ['patch', '2.29.1'],
    ['minor', '2.30.0'],
    ['major', '2.0.0'],
    ['minor', '3.0.0'], // 3.0.0 is only ever a major
    ['patch', '3.0.0'],
    ['minor', '3.1.0'],
    ['patch', '3.0.1'],
    ['major', '4.0.0'],
    ['major', '3.0.0-rc.1'],
    ['minor', '3.0.0-beta.2'],
    ['patch', '2.29.1-rc.1'],
    ['major', '3.0.0+build.5'],
    ['patch', '1.41.1'],
  ])('refuses %s → %s even with the flag', (bump, version) => {
    const result = gate(bump, version, '0', '1')
    expect(result.exitCode).toBe(1)
    expect(result.stderr).toContain('before GA')
  })

  it.each<[string, string]>([
    ['patch', '2.29.1'],
    ['minor', '2.30.0'],
    ['major', '3.0.0-rc.1'],
  ])('refuses %s → %s without the flag', (bump, version) => {
    expect(gate(bump, version, '0', '0').exitCode).toBe(1)
  })
})

describe('version_gate — after GA (v3.0.0 tag exists)', () => {
  it.each<[string, string]>([
    ['minor', '3.1.0'],
    ['patch', '3.0.1'],
    ['minor', '3.10.0'],
    ['patch', '3.1.10'],
  ])('accepts %s → %s', (bump, version) => {
    expect(gate(bump, version, '1', '0').exitCode).toBe(0)
    expect(gate(bump, version, '1', '1').exitCode).toBe(0)
  })

  it.each<[string, string]>([
    ['major', '4.0.0'],
    ['major', '3.0.0'],
    ['major', '3.1.0'], // a major bump is refused whatever version it computes
    ['major', '2.0.0'],
  ])('refuses the major %s → %s, naming Major lines', (bump, version) => {
    for (const flag of ['0', '1']) {
      const result = gate(bump, version, '1', flag)
      expect(result.exitCode).toBe(1)
      expect(result.stderr).toContain('no majors')
      expect(result.stderr).toContain('Major lines')
    }
  })

  it.each<[string, string]>([
    ['patch', '3.0.0'],
    ['minor', '3.0.0'],
  ])('refuses %s → %s as a recomputed 3.0.0', (bump, version) => {
    const result = gate(bump, version, '1', '1')
    expect(result.exitCode).toBe(1)
    expect(result.stderr).toContain('v3.0.0 has shipped')
    expect(result.stderr).toContain('out of sync')
  })

  it.each<[string, string]>([
    ['patch', '2.29.1'],
    ['minor', '2.30.0'],
    ['patch', '1.41.1'],
    ['minor', '3.1.0-rc.1'],
    ['patch', '3.0.1+build.5'],
    ['minor', '4.1.0'],
  ])('refuses %s → %s as not a stable 3.x', (bump, version) => {
    const result = gate(bump, version, '1', '0')
    expect(result.exitCode).toBe(1)
    expect(result.stderr).toContain('only stable 3.x')
  })
})

describe('version_gate — fails closed', () => {
  it.each<[string, string, string]>([
    ['', '3.0.0', 'unparsed bump'],
    ['unknown', '3.0.0', 'unparsed bump'],
    ['major', '', 'no computed version'],
    ['minor', '', 'no computed version'],
  ])('refuses bump %p version %p in every state', (bump, version, reason) => {
    for (const [gaTag, gaFlag] of [
      ['0', '0'],
      ['0', '1'],
      ['1', '0'],
      ['1', '1'],
    ]) {
      const result = gate(bump, version, gaTag, gaFlag)
      expect(result.exitCode).toBe(1)
      expect(result.stderr).toContain(reason)
    }
  })

  it.each<[string, string]>([
    ['', '1'],
    ['1', ''],
    ['yes', '1'],
    ['0', '2'],
    ['', ''],
  ])('refuses ga_tag_exists %p / ga_flag %p that is not 0|1', (gaTag, gaFlag) => {
    const result = gate('major', '3.0.0', gaTag, gaFlag)
    expect(result.exitCode).toBe(1)
    expect(result.stderr).toContain('must each be 0 or 1')
  })
})

describe('ga_tag_exists', () => {
  const repo = repoWith([['feat: first', 'a.txt']])
  const lsRemote = (body: string): Run =>
    run(`cd "$1"; shift; git() { ${body}; }; ga_tag_exists`, repo.dir)

  it('prints 1 when git ls-remote prints a v3.0.0 ref', () => {
    const result = lsRemote('echo "$*" > ls-args; printf "abc123\\trefs/tags/v3.0.0\\n"')
    expect(result.exitCode).toBe(0)
    expect(result.stdout).toBe('1')
    expect(readFileSync(join(repo.dir, 'ls-args'), 'utf8')).toContain(
      'ls-remote --tags origin v3.0.0',
    )
  })

  it('prints 0 when git ls-remote prints nothing', () => {
    const result = lsRemote('true')
    expect(result.exitCode).toBe(0)
    expect(result.stdout).toBe('0')
  })

  it('fails closed, printing nothing, when the remote cannot be read', () => {
    const result = lsRemote('return 128')
    expect(result.exitCode).toBe(1)
    expect(result.stdout).toBe('')
    expect(result.stderr).toContain('cannot read the tags')
  })
})

type Repo = {
  dir: string
  commit: (subject: string, ...paths: string[]) => void
  tag: (name: string) => void
}

/** A throwaway repo whose `origin/master` follows HEAD; `commit` adds a commit touching `paths`. */
function repoWith(commits: [string, ...string[]][]): Repo {
  const dir = mkdtempSync(join(tmpdir(), 'release-test-'))
  const git = (...args: string[]) => {
    const r = Bun.spawnSync(
      [
        'git',
        '-c',
        'user.name=t',
        '-c',
        'user.email=t@example.com',
        '-c',
        'commit.gpgsign=false',
        ...args,
      ],
      { cwd: dir, stdout: 'pipe', stderr: 'pipe' },
    )
    if (r.exitCode !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr.toString()}`)
  }
  const commit = (subject: string, ...paths: string[]) => {
    for (const path of paths) {
      mkdirSync(dirname(join(dir, path)), { recursive: true })
      writeFileSync(join(dir, path), `${subject}\n`)
    }
    git('add', '-A')
    git('commit', '-q', '--allow-empty', '-m', subject)
    git('update-ref', 'refs/remotes/origin/master', 'HEAD')
  }
  git('init', '-q', '-b', 'master')
  for (const [subject, ...paths] of commits) commit(subject, ...paths)
  return { dir, commit, tag: (name) => git('tag', name) }
}

/** `run` inside `dir`, with `gh` replaced by `ghBody` (its args reach the stub as "$@"). */
function runIn(dir: string, ghBody: string, body: string, ...args: string[]): Run {
  return run(`cd "$1"; shift; gh() { ${ghBody}; }; ${body}`, dir, ...args)
}

/** One run as `gh run list --json event,status,conclusion,headSha,displayTitle` prints it. */
const ciRun = (event: string, status: string, conclusion: string, sha: string, title = 'CI') => ({
  event,
  status,
  conclusion,
  headSha: sha,
  displayTitle: title,
})
/** a gh stub that prints these runs as JSON */
const ghRuns = (...runs: ReturnType<typeof ciRun>[]) => `echo '${JSON.stringify(runs)}'`

describe('ci_green', () => {
  const repo = repoWith([
    ['feat: first', 'a.txt'],
    ['fix: head', 'b.txt'],
    ['chore: release 1.0.0 [skip ci]', 'c.txt'],
  ])
  const head = Bun.spawnSync(['git', 'rev-parse', 'HEAD~1'], { cwd: repo.dir })
    .stdout.toString()
    .trim()
  const other = 'f'.repeat(40)
  const dispatch = `gh workflow run ci.yml --ref master -f sha=${head}`

  const nightly = (status: string, conclusion: string, sha: string) =>
    ciRun('schedule', status, conclusion, sha, `CI full run of ${sha}`)

  it('passes on a completed/success nightly run of the newest non-release commit', () => {
    const result = runIn(repo.dir, ghRuns(nightly('completed', 'success', head)), 'ci_green master')
    expect(result.exitCode).toBe(0)
  })

  it('passes on a dispatched full run whose title names the head', () => {
    const runs = ghRuns(
      ciRun('push', 'completed', 'cancelled', head),
      // a dispatch runs on the branch tip, the release commit, so only its title names the head
      ciRun('workflow_dispatch', 'completed', 'success', other, `CI full run of ${head}`),
    )
    expect(runIn(repo.dir, runs, 'ci_green master').exitCode).toBe(0)
  })

  it('asks gh for the CI workflow of the branch and reads the non-release head, skipping the [skip ci] release commit', () => {
    // the function discards gh's stderr, so the stub records its arguments in a file
    runIn(
      repo.dir,
      `echo "$*" > gh-args; ${ghRuns(nightly('completed', 'success', head))}`,
      'ci_green master',
    )
    const args = readFileSync(join(repo.dir, 'gh-args'), 'utf8')
    expect(args).toContain('--workflow CI')
    expect(args).toContain('--branch master')
    expect(
      runIn(repo.dir, ghRuns(nightly('completed', 'success', other)), 'ci_green master').exitCode,
    ).toBe(1)
  })

  it.each<[string, string]>([
    ['completed', 'failure'],
    ['completed', 'cancelled'],
    ['in_progress', ''],
    ['queued', ''],
  ])('refuses a %s/%s full run', (status, conclusion) => {
    const result = runIn(repo.dir, ghRuns(nightly(status, conclusion, head)), 'ci_green master')
    expect(result.exitCode).toBe(1)
    expect(result.stderr).toContain(`'${status}/${conclusion}'`)
    expect(result.stderr).toContain('green full CI run')
  })

  it.each(['push', 'pull_request'])(
    'does not take a green %s run, which runs part of the matrices, and names the dispatch',
    (event) => {
      const result = runIn(
        repo.dir,
        ghRuns(ciRun(event, 'completed', 'success', head)),
        'ci_green master',
      )
      expect(result.exitCode).toBe(1)
      expect(result.stderr).toContain("'no run'")
      expect(result.stderr).toContain(dispatch)
    },
  )

  it('refuses when there is no run at all', () => {
    const result = runIn(repo.dir, 'true', 'ci_green master')
    expect(result.exitCode).toBe(1)
    expect(result.stderr).toContain("'no run'")
    expect(result.stderr).toContain(dispatch)
  })

  it('refuses when gh fails', () => {
    const result = runIn(repo.dir, 'return 1', 'ci_green master')
    expect(result.exitCode).toBe(1)
    expect(result.stderr).toContain("'no run'")
  })

  it('refuses without a branch', () => {
    expect(
      runIn(repo.dir, ghRuns(nightly('completed', 'success', head)), 'ci_green').exitCode,
    ).toBe(1)
  })

  it('refuses when origin/<branch> does not exist', () => {
    const result = runIn(repo.dir, ghRuns(nightly('completed', 'success', head)), 'ci_green nope')
    expect(result.exitCode).toBe(1)
    expect(result.stderr).toContain('no non-release commit')
  })
})

const pkg = 'packages/basalt-ui'
const nextNotes = `${pkg}/releases/next.md`

/** Writes next.md as the notes skill does and commits it. */
function writeNotes(repo: Repo, text: string): void {
  mkdirSync(dirname(join(repo.dir, nextNotes)), { recursive: true })
  writeFileSync(join(repo.dir, nextNotes), text)
  repo.commit('docs: release notes')
}

const head = (dir: string): string =>
  Bun.spawnSync(['git', 'rev-parse', 'HEAD'], { cwd: dir }).stdout.toString().trim()

const covering = (sha: string, body = '### Table\n\n- Rows can be picked.') =>
  `<!-- covers: ${sha} -->\n\n${body}\n`

describe('notes_fresh', () => {
  const fresh = (dir: string): Run => run('cd "$1"; shift; notes_fresh "$@"', dir, 'master', pkg)

  /** A package repo whose notes cover its newest commit. */
  function noted(): Repo {
    const repo = repoWith([['feat: first', `${pkg}/a.ts`]])
    writeNotes(repo, covering(head(repo.dir)))
    return repo
  }

  it('passes on notes that cover every bumping package commit', () => {
    const repo = noted()
    repo.commit('docs: package words', `${pkg}/b.md`)
    repo.commit('feat: outside the package', 'apps/site.ts')
    expect(fresh(repo.dir).exitCode).toBe(0)
  })

  it('refuses a missing file, naming the skill', () => {
    const result = fresh(repoWith([['feat: first', `${pkg}/a.ts`]]).dir)
    expect(result.exitCode).toBe(1)
    expect(result.stderr).toContain('is missing')
    expect(result.stderr).toContain('.claude/skills/release-notes/SKILL.md')
  })

  it.each(['', '<!-- covers: 1234567 -->\n', '<!-- covers: 1234567 -->\n\n### Table\n\n'])(
    'refuses a file with no text: %p',
    (text) => {
      const repo = noted()
      writeNotes(repo, text)
      const result = fresh(repo.dir)
      expect(result.exitCode).toBe(1)
      expect(result.stderr).toContain('is empty')
    },
  )

  it.each(['### Table\n\n- Rows can be picked.\n', covering('0000000')])(
    'refuses notes that name no commit of the branch: %p',
    (text) => {
      const repo = noted()
      writeNotes(repo, text)
      const result = fresh(repo.dir)
      expect(result.exitCode).toBe(1)
      expect(result.stderr).toContain('covers')
    },
  )

  it('refuses stale notes and names exactly the uncovered commits', () => {
    const repo = noted()
    repo.commit('feat: a late feature', `${pkg}/b.ts`)
    repo.commit('fix: a late fix', `${pkg}/c.ts`)
    repo.commit('Revert "feat: first"', `${pkg}/d.ts`)
    repo.commit('test: a late test', `${pkg}/e.ts`)
    repo.commit('fix: outside the package', 'apps/site.ts')
    const result = fresh(repo.dir)
    expect(result.exitCode).toBe(1)
    expect(result.stderr).toContain('feat: a late feature')
    expect(result.stderr).toContain('fix: a late fix')
    expect(result.stderr).toContain('Revert "feat: first"')
    expect(result.stderr).not.toContain('a late test')
    expect(result.stderr).not.toContain('outside the package')
    expect(result.stderr).toContain('release-notes')
  })
})

/** The GitHub release name .releaserc.json's template gives these notes, rendered as @semantic-release/github does. */
async function releaseName(notes: string): Promise<string> {
  const config = JSON.parse(
    readFileSync(join(import.meta.dirname, '..', '.releaserc.json'), 'utf8'),
  ) as {
    plugins: unknown[]
  }
  const github = config.plugins.find(
    (plugin): plugin is [string, { releaseNameTemplate: string }] =>
      Array.isArray(plugin) && plugin[0] === '@semantic-release/github',
  )
  if (!github) throw new Error('.releaserc.json configures no @semantic-release/github')
  const lodash = Bun.resolveSync(
    'lodash-es',
    Bun.resolveSync('@semantic-release/github', import.meta.dirname),
  )
  const { template } = (await import(lodash)) as {
    template: (source: string) => (data: object) => string
  }
  return template(github[1].releaseNameTemplate)({ nextRelease: { notes } })
}

/** The semantic-release context of `repo` since the tag `v1.0.0`, as the plugin reads it. */
function releaseContext(repo: Repo, version = '1.1.0') {
  const git = (...args: string[]) =>
    Bun.spawnSync(['git', ...args], { cwd: repo.dir })
      .stdout.toString()
      .trim()
  const commits = git('log', '--format=%H%x09%s', 'v1.0.0..HEAD')
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [hash = '', message = ''] = line.split('\t')
      return { hash, message }
    })
  return {
    cwd: repo.dir,
    commits,
    lastRelease: { gitHead: git('rev-parse', 'v1.0.0'), gitTag: 'v1.0.0' },
    nextRelease: { version },
    logger: { log: () => {} },
  }
}

function released(): Repo {
  const repo = repoWith([['feat: old', `${pkg}/a.ts`]])
  repo.tag('v1.0.0')
  return repo
}

describe('release plugin — analyzeCommits', () => {
  it('ignores a feat and a breaking commit outside the package', async () => {
    const repo = released()
    repo.commit('feat!: a root break', 'apps/site.ts')
    repo.commit('feat: a root feature', 'root.txt')
    expect(await analyzeCommits({}, releaseContext(repo))).toBeNull()
  })

  it('bumps by the package commits alone', async () => {
    const repo = released()
    repo.commit('fix: in the package', `${pkg}/b.ts`)
    repo.commit('feat: a root feature', 'root.txt')
    expect(await analyzeCommits({}, releaseContext(repo))).toBe('patch')
  })
})

describe('release plugin — notes', () => {
  function withNotes(): Repo {
    const repo = released()
    repo.commit('fix: keep `<Table>` and <b> from @types/node apart', `${pkg}/b.ts`)
    repo.commit('feat: a root feature', 'root.txt')
    writeNotes(
      repo,
      covering(head(repo.dir), '### Table\n\n- Pick rows, see [the rows](../MIGRATING.md#rows).'),
    )
    return repo
  }

  it('publishes next.md, then the collapsed list of package commits only', () => {
    const notes = generateNotes({}, releaseContext(withNotes()))
    expect(notes).toStartWith(
      '## [1.1.0](https://github.com/jkrumm/basalt-ui/compare/v1.0.0...v1.1.0) (',
    )
    expect(notes).toContain(
      '* Pick rows, see [the rows](https://github.com/jkrumm/basalt-ui/blob/v1.1.0/packages/basalt-ui/MIGRATING.md#rows).',
    )
    expect(notes).not.toContain('<!--')
    expect(notes).toContain('<summary>2 commits to packages/basalt-ui</summary>')
    expect(notes).toContain('* fix: keep `<Table>` and &lt;b> from `@types/node` apart ([')
    expect(notes).not.toContain('a root feature')
    expect(notes.indexOf('<details>')).toBeGreaterThan(notes.indexOf('Pick rows'))
  })

  it('links the comparison instead of the commit list on a major', () => {
    const notes = generateNotes({}, releaseContext(withNotes(), '2.0.0'))
    expect(notes).not.toContain('<details>')
    expect(notes).not.toContain('keep `<Table>`')
    expect(notes).toEndWith(
      '2 commits to packages/basalt-ui: [full comparison](https://github.com/jkrumm/basalt-ui/compare/v1.0.0...v2.0.0)',
    )
  })

  it('moves next.md to the version and generates the same text after the release commit', () => {
    const repo = withNotes()
    const context = releaseContext(repo)
    const before = generateNotes({}, context)
    prepare({}, context)
    expect(readFileSync(join(repo.dir, nextNotes), 'utf8')).toBe('')
    expect(readFileSync(join(repo.dir, `${pkg}/releases/1.1.0.md`), 'utf8')).toStartWith(
      '### Table',
    )
    repo.commit('chore: release 1.1.0 [skip ci]')
    expect(generateNotes({}, context)).toBe(before)
  })

  it('puts the title on the version heading and names the GitHub release by both', async () => {
    const repo = released()
    repo.commit('feat: rows', `${pkg}/b.ts`)
    writeNotes(repo, covering(head(repo.dir), '# Rows you can pick\n\n### Table\n\n- Pick rows.'))
    const notes = generateNotes({}, releaseContext(repo))
    expect(notes.split('\n')[0]).toMatch(
      /^## \[1\.1\.0\]\(\S+\) \(\d{4}-\d{2}-\d{2}\) — Rows you can pick$/,
    )
    expect(notes).not.toContain('\n# Rows')
    expect(await releaseName(notes)).toBe('v1.1.0 — Rows you can pick')
  })

  it('names an untitled release by its tag', async () => {
    expect(await releaseName(generateNotes({}, releaseContext(withNotes())))).toBe('v1.1.0')
  })

  it('refuses notes that hold only a title', () => {
    const repo = released()
    writeNotes(repo, covering(head(repo.dir), '# A title alone'))
    expect(() => generateNotes({}, releaseContext(repo))).toThrow('release-notes')
  })

  it('refuses to publish or file empty notes', () => {
    const context = releaseContext(released())
    expect(() => generateNotes({}, context)).toThrow('release-notes')
    expect(() => prepare({}, context)).toThrow('empty')
  })

  it('cuts a list too long for a GitHub release body', () => {
    const repo = released()
    for (let i = 0; i < 12; i++) repo.commit(`fix: ${'x'.repeat(6000)} ${i}`, `${pkg}/${i}.ts`)
    writeNotes(repo, covering(head(repo.dir)))
    const notes = generateNotes({}, releaseContext(repo))
    expect(notes.length).toBeLessThan(65_000)
    expect(notes).toMatch(/\* and \d+ older commits: \[full comparison\]/)
  })
})

describe('sourcing and direct runs', () => {
  it('sourcing leaves errexit, nounset and pipefail off', () => {
    const result = run('[[ $- != *e* && $- != *u* ]] && ! shopt -oq pipefail && echo clean')
    expect(result.stdout).toBe('clean')
  })

  it('a direct run still parses its mode argument (usage error, exit 2)', () => {
    const result = Bun.spawnSync(['bash', script, 'bogus'], {
      stdout: 'pipe',
      stderr: 'pipe',
    })
    expect(result.exitCode).toBe(2)
  })
})
