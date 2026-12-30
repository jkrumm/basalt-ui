/**
 * `release.sh`'s pure rules, sourced (not run) so nothing is dispatched: the
 * version gate (pre-GA: only the owner-flagged 3.0.0; post-GA: non-major 3.x) and the
 * release-notes check; and the semantic-release plugin, `release-plugin.ts`.
 */
import { afterAll, describe, expect, it } from 'bun:test'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import {
  analyzeCommits,
  generateNotes,
  nextRelease,
  prepare,
  renderNotes,
} from './release-plugin.ts'

/** Every scratch dir this file makes; removed once its tests have run. */
const scratchDirs: string[] = []
function scratchDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  scratchDirs.push(dir)
  return dir
}
// The lock test's dir holds a full install (~1 GiB), so its removal outlasts bun's 5 s hook default.
afterAll(() => {
  for (const dir of scratchDirs.splice(0)) rmSync(dir, { recursive: true, force: true })
}, 60_000)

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
  const dir = scratchDir('release-test-')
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

/** `run` inside `dir`, with `gh` replaced by `ghBody` (its args reach the stub as "$@"), on PATH for what bash starts. */
function runIn(dir: string, ghBody: string, body: string, ...args: string[]): Run {
  const bin = scratchDir('release-gh-')
  writeFileSync(join(bin, 'gh'), `#!/usr/bin/env bash\n${ghBody}\n`, { mode: 0o755 })
  return run(`cd "$1"; PATH="$2:$PATH"; shift 2; ${body}`, dir, bin, ...args)
}

/** One run as `gh run list --json` prints it. */
const ciRun = (event: string, status: string, conclusion: string, sha: string, title = 'CI') => ({
  databaseId: 7,
  event,
  status,
  conclusion,
  headSha: sha,
  displayTitle: title,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
})
/** a gh stub that prints these runs as JSON, those of the `--event` asked for */
const ghRuns = (...runs: ReturnType<typeof ciRun>[]) =>
  `event=""; while [ $# -gt 0 ]; do [ "$1" != --event ] || event="$2"; shift; done
echo '${JSON.stringify(runs)}' | jq -c --arg e "$event" 'map(select($e == "" or .event == $e))'`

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
      `echo "$*" >> gh-args\n${ghRuns(nightly('completed', 'success', head))}`,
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
    expect(result.stderr).toContain(status)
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
      expect(result.stderr).toContain('no full run')
      expect(result.stderr).toContain(dispatch)
    },
  )

  it('takes a recent green full run on an ancestor of a head with a green push run, and names it', () => {
    const ancestor = Bun.spawnSync(['git', 'rev-parse', 'HEAD~2'], { cwd: repo.dir })
      .stdout.toString()
      .trim()
    const runs = ghRuns(
      nightly('completed', 'success', ancestor),
      ciRun('push', 'completed', 'success', head),
    )
    const result = runIn(repo.dir, runs, 'ci_green master')
    expect(result.exitCode).toBe(0)
    expect(result.stderr).toContain(`stands on the full CI run of ${ancestor.slice(0, 8)}`)
    expect(result.stderr).toContain('/actions/runs/7')
  })

  it('refuses when there is no run at all', () => {
    const result = runIn(repo.dir, ghRuns(), 'ci_green master')
    expect(result.exitCode).toBe(1)
    expect(result.stderr).toContain('no full run')
    expect(result.stderr).toContain(dispatch)
  })

  it('refuses when gh fails', () => {
    const result = runIn(repo.dir, 'exit 1', 'ci_green master')
    expect(result.exitCode).toBe(1)
    expect(result.stderr).toContain('cannot be read')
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
const unreleased = `${pkg}/.changes/unreleased`

describe('notes_ready', () => {
  const ready = (dir: string): Run => run('cd "$1"; shift; notes_ready "$@"', dir, 'master', pkg)

  it.each([`${unreleased}/Fixed-1.yaml`, `${unreleased}/lead.md`])(
    'passes with %s on master',
    (path) => {
      const repo = repoWith([['feat: first', `${pkg}/a.ts`]])
      repo.commit('docs: notes', path)
      expect(ready(repo.dir).exitCode).toBe(0)
    },
  )

  it.each([[[]], [[`${unreleased}/.gitkeep`]]])(
    'refuses a master with no fragment: %p',
    (files) => {
      const repo = repoWith([['feat: first', `${pkg}/a.ts`]])
      if (files.length > 0) repo.commit('chore: keep', ...files)
      const result = ready(repo.dir)
      expect(result.exitCode).toBe(1)
      expect(result.stderr).toContain('no fragment')
      expect(result.stderr).toContain('changie new')
    },
  )
})

describe('stale_pictures', () => {
  const read = (bun: string): Run => run(`bun() { ${bun}; }; stale_pictures`)

  it('prints nothing when every picture is fresh', () => {
    const result = read('echo "proof: the committed objects match the package"')
    expect(result.exitCode).toBe(0)
    expect(result.stdout).toBe('')
  })

  it('prints the stale lines alone and passes', () => {
    const result = read('printf "skipped: repo\\nwarning: charts: changed\\n"')
    expect(result.exitCode).toBe(0)
    expect(result.stdout).toBe('warning: charts: changed')
  })

  it('refuses a proof that no longer matches the package', () => {
    const result = read('echo "parts no longer matches" >&2; return 1')
    expect(result.exitCode).toBe(1)
    expect(result.stderr).toContain('parts no longer matches')
  })
})

/**
 * A checkout of a scratch origin that holds the real release.sh and proofs.sh, with every outside tool replaced: `gh`, `bun`, `npm`,
 * `make`, `node` and `factory` write what they were asked into one log. `proof.json` holding "stale" is a stale proof,
 * and origin's master is one commit ahead of the checkout.
 */
function releaseSandbox({ registryTimeout }: { registryTimeout?: number } = {}) {
  const root = scratchDir('release-run-')
  const origin = join(root, 'origin.git')
  const checkout = join(root, 'checkout')
  const bin = join(root, 'bin')
  const log = join(root, 'log')
  const proof = 'apps/marketing/src/data/proof.json'
  const env = {
    ...process.env,
    PATH: `${bin}:${process.env['PATH']}`,
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_AUTHOR_NAME: 't',
    GIT_AUTHOR_EMAIL: 't@example.com',
    GIT_COMMITTER_NAME: 't',
    GIT_COMMITTER_EMAIL: 't@example.com',
    ROOT: root,
    YES: '1',
  }
  const sh = (cwd: string, command: string): string => {
    const r = Bun.spawnSync(['bash', '-ec', command], { cwd, env, stdout: 'pipe', stderr: 'pipe' })
    if (r.exitCode !== 0) throw new Error(`${command}: ${r.stderr.toString()}`)
    return r.stdout.toString().trim()
  }
  const stub = (name: string, body: string) => {
    mkdirSync(bin, { recursive: true })
    writeFileSync(join(bin, name), `#!/usr/bin/env bash\n${body}\n`, { mode: 0o755 })
  }
  const note = (name: string) => `echo "${name} $*" >> "$ROOT/log"`

  stub('make', note('make'))
  stub('node', 'exit 0')
  stub(
    'npm',
    `${note('npm')}
case "$*" in
  *basalt-ui@3.1.0*) echo 3.1.0 ;;
  *) cat "$ROOT/served" 2>/dev/null || echo 3.1.0 ;;
esac`,
  )
  stub('sleep', 'exit 0')
  stub(
    'factory',
    `${note('factory')}
case "$1" in
  signal)
    [ ! -e "$ROOT/break-signal" ] || exit 1
    [ ! -e "$ROOT/answer-signal" ] || { echo "{\\"outcome\\":\\"$(cat "$ROOT/answer-signal")\\"}"; exit 0; }
    # intake: a title an open Issue carries is added to that Issue
    title=""
    while [ $# -gt 0 ]; do [ "$1" != --title ] || title="$2"; shift; done
    if grep -qxF "$title" "$ROOT/issues" 2>/dev/null; then echo '{"outcome":"amended"}'
    else echo "$title" >> "$ROOT/issues"; echo '{"outcome":"filed"}'; fi ;;
  merge-lock)
    # a holder the process table does not show: the stub replaces itself, and refuses the second ask it would cause
    if [ -e "$ROOT/hidden-holder" ]; then
      [ ! -e "$ROOT/asked" ] || exit 75
      touch "$ROOT/asked"
      shift 4; exec "$@"
    fi
    status=0; shift 4; "$@" || status=$?
    echo "lock released" >> "$ROOT/log"
    exit "$status" ;;
  *) shift 5; exec "$@" ;;
esac`,
  )
  stub(
    'bun',
    `${note('bun')}
case "$*" in
  *release-proof.ts*) exec '${process.execPath}' "$@" ;;
  *"proof.ts --check")
    [ ! -e "$ROOT/break-proof" ] || { echo "parts no longer matches" >&2; exit 1; }
    if grep -q stale ${proof}; then echo "warning: dashboard: its route changed"; fi ;;
  *"proof.ts --stale")
    # another session moves the checkout the run was started from
    [ ! -e "$ROOT/switch-checkout" ] || git -C "$ROOT/checkout" switch --quiet -c other-session origin/master
    echo fresh > ${proof}; [ ! -e "$ROOT/break-retake" ] ;;
  *merge-guard.ts*)
    # someone who holds no lock merges a file while CI is on its way. The flag file holds the path.
    if [ -e "$ROOT/guard-merge" ]; then
      path=$(cat "$ROOT/guard-merge"); rm "$ROOT/guard-merge"
      git clone --quiet "$ROOT/origin.git" "$ROOT/other"
      (cd "$ROOT/other" && mkdir -p "$(dirname "$path")" && echo theirs > "$path" && git add -A &&
        git commit -qm "feat: unread" && git push --quiet origin master)
    fi
    if [ -e "$ROOT/guard-refuses-once" ]; then rm "$ROOT/guard-refuses-once"; exit 1; fi
    [ ! -e "$ROOT/break-guard" ] ;;
  *"release-plugin.ts notes"*) [ ! -e "$ROOT/break-notes" ] ;;
  *"release-plugin.ts next") [ -e "$ROOT/nothing-next" ] || echo "minor 3.1.0" ;;
esac`,
  )
  stub(
    'gh',
    `${note('gh')}
count() { cat "$ROOT/$1" 2>/dev/null || echo 0; }
bump() { echo $(($(count "$1") + 1)) > "$ROOT/$1"; }
case "$1 $2" in
  "auth status") [ ! -e "$ROOT/no-auth" ] ;;
  "workflow run")
    case "$3" in
      ci.yml)
        # a merge by someone who holds no lock, while the full run is on its way
        # The flag file holds how many dispatches bring one, nothing for one.
        if [ -e "$ROOT/foreign-merge" ]; then
          left=$(count foreign-merge); left=\${left:-1}
          if [ "$left" -gt 1 ]; then echo $((left - 1)) > "$ROOT/foreign-merge"; else rm "$ROOT/foreign-merge"; fi
          [ -d "$ROOT/other" ] || git clone --quiet "$ROOT/origin.git" "$ROOT/other"
          (cd "$ROOT/other" && git pull --quiet && echo "$left" > foreign.txt &&
            git add -A && git commit -qm "feat: unread" && git push --quiet origin master)
        fi
        sha=\${7#sha=}; echo "[{\\"databaseId\\":7,\\"event\\":\\"workflow_dispatch\\",\\"status\\":\\"completed\\",\\"conclusion\\":\\"success\\",\\"displayTitle\\":\\"CI full run of $sha\\"}]" > "$ROOT/ci.json" ;;
      *)
        bump release; [ "$7" = dry_run=true ] || bump publish
        [ ! -e "$ROOT/flaky-list" ] || touch "$ROOT/fail-next-list" ;;
    esac ;;
  "run list")
    # "unlisted" names the workflow whose listing fails; "fail-next-list" fails one listing
    if [ "$(cat "$ROOT/unlisted" 2>/dev/null)" = "$4" ]; then echo "HTTP 502" >&2; exit 1; fi
    if [ -e "$ROOT/fail-next-list" ]; then rm "$ROOT/fail-next-list"; exit 1; fi
    if [ "$4" = "Publish to npm" ] && [ -e "$ROOT/unlisted-second-publish" ]; then
      bump publish-lists; [ "$(count publish-lists)" != 2 ] || exit 1
    fi
    case "$4" in
      CI) cat "$ROOT/ci.json" 2>/dev/null || echo "[]" ;;
      "Make Release") count release ;;
      *) if [ -e "$ROOT/publish-unlisted" ]; then rm "$ROOT/publish-unlisted"; exit 1; fi; count publish ;;
    esac ;;
  "run view")
    case "$*" in
      *--log*) [ -e "$ROOT/no-version" ] && { echo "an unexpected log"; exit 0; }; printf "Analysis of 1 commits complete: minor release\\nThe next release version is 3.1.0\\n" ;;
      *conclusion*) echo success ;;
      *) if [ "$3" = 4 ] && [ -e "$ROOT/publish-busy" ]; then rm "$ROOT/publish-busy"; echo in_progress; else echo completed; fi ;;
    esac ;;
  "pr create")
    if [ -e "$ROOT/pr-lag" ]; then rm "$ROOT/pr-lag"; echo "GraphQL: No commits between master and x (createPullRequest)" >&2; exit 1; fi
    [ ! -e "$ROOT/pr-broken" ] || { echo "GraphQL: something else" >&2; exit 1; } ;;
  "pr merge") git push --quiet origin "$3:master" ;;
  "release view") [ ! -e "$ROOT/no-release" ] || { echo "release not found" >&2; exit 1; } ;;
  "release create") bump publish ;;
esac`,
  )

  mkdirSync(checkout, { recursive: true })
  sh(root, `git init -q --bare -b master origin.git`)
  sh(checkout, `git init -q -b master && git remote add origin '${origin}'`)
  for (const [path, text] of [
    [proof, 'stale\n'],
    ['apps/marketing/src/assets/proof/dashboard.avif', 'picture\n'],
    ['packages/basalt-ui/.changes/unreleased/Fixed-1.yaml', 'kind: Fixed\n'],
    [
      'scripts/release.sh',
      readFileSync(script, 'utf8').replace(
        /^REGISTRY_TIMEOUT=3600$/m,
        `REGISTRY_TIMEOUT=${registryTimeout ?? 3600}`,
      ),
    ],
    ['scripts/proofs.sh', readFileSync(join(import.meta.dirname, 'proofs.sh'), 'utf8')],
    [
      'scripts/release-proof.ts',
      readFileSync(join(import.meta.dirname, 'release-proof.ts'), 'utf8'),
    ],
  ] as const) {
    mkdirSync(dirname(join(checkout, path)), { recursive: true })
    writeFileSync(join(checkout, path), text, { mode: path.endsWith('.sh') ? 0o755 : 0o644 })
  }
  sh(checkout, 'git add -A && git commit -qm "fix: a fix" && git tag v3.0.0')
  sh(checkout, 'git push -q origin master v3.0.0')
  sh(checkout, 'git commit -q --allow-empty -m "docs: another merge" && git push -q origin master')
  sh(checkout, 'git reset -q --hard HEAD~1')

  const exec = (command: string[]) => {
    const r = Bun.spawnSync(command, { cwd: checkout, env, stdout: 'pipe', stderr: 'pipe' })
    return { exitCode: r.exitCode, out: r.stdout.toString() + r.stderr.toString() }
  }

  return {
    root,
    checkout,
    proof,
    git: (command: string) => sh(checkout, `git ${command}`),
    release: (...args: string[]) => exec(['scripts/release.sh', ...args]),
    proofs: () => exec(['scripts/proofs.sh']),
    wrapped: (path: string) =>
      exec(['factory', 'merge-lock', '--project', 'basalt-ui', '--', path]),
    calls: () => (existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n') : []),
  }
}

type Sandbox = ReturnType<typeof releaseSandbox>

/** The recorded calls that would branch, open or merge a pull request, or retake a picture. */
const landing = (box: Sandbox): string[] =>
  box.calls().filter((call) => /gh pr |merge-guard|--stale/.test(call))
const published = (box: Sandbox): string[] =>
  box.calls().filter((call) => call.includes('dry_run=false'))
const signals = (box: Sandbox): string =>
  box
    .calls()
    .join('\n')
    .match(/^factory signal file[\s\S]*?(?=^(?:gh|bun|npm|make) |(?![\s\S]))/m)?.[0] ?? ''

/** Asserts that no retake branch and no throwaway worktree is left, and the checkout is clean. */
function expectCleanedUp(box: Sandbox): void {
  expect(box.git('branch --list "chore/proofs-*"')).toBe('')
  expect(box.git('worktree list')).not.toContain('/tree ')
  expect(box.git('status --porcelain')).toBe('')
}

/** Asserts that the calls holding each part happened, in this order. */
function inOrder(box: Sandbox, parts: string[]): void {
  const calls = box.calls()
  const at = parts.map((part) => calls.findIndex((call) => call.includes(part)))
  expect(at.every((index) => index >= 0)).toBe(true)
  expect(at).toEqual(at.toSorted((a, b) => a - b))
}

describe('a whole release run', () => {
  it('publishes with a stale picture, opening no pull request, and files the retake', () => {
    const box = releaseSandbox()
    const result = box.release()
    expect(result.out).toContain('registry serves 3.1.0')
    expect(result.exitCode).toBe(0)
    const head = box.git('rev-parse HEAD')
    expect(box.git('log -2 --format=%s')).toBe('docs: another merge\nfix: a fix')
    expect(box.git(`show HEAD:${box.proof}`)).toBe('stale')
    expect(box.git("branch '--format=%(refname:short)'")).toBe('master')
    expect(landing(box)).toEqual([])
    inOrder(box, [
      'bun install --frozen-lockfile',
      `workflow run ci.yml --ref master -f sha=${head}`,
      'dry_run=true',
      'dry_run=false',
      'factory signal file --from agent:basalt-ui --repo basalt-ui',
      'bump-issues.ts',
      'shown.ts --file',
    ])
    const signal = signals(box)
    for (const line of ['why: ', 'what: stale pictures: dashboard ', 'change: ', 'acceptance: ']) {
      expect(signal).toContain(line)
    }
    expect(signal).toContain('make proofs')
  }, 60_000)

  it('finishes a half release: GitHub release and publish, no new release run', () => {
    const box = releaseSandbox()
    box.git('merge -q --ff-only origin/master')
    writeFileSync(join(box.root, 'checkout/packages/basalt-ui/.changes/3.1.0.md'), '## [3.1.0]\n')
    box.git(
      'add -A && git commit -qm "chore: release 3.1.0 [skip ci]" && git push -q origin master',
    )
    writeFileSync(join(box.root, 'no-release'), '')
    const sha = box.git('rev-parse HEAD')
    expect(box.release('dry').out).toContain('v3.1.0 is half released')
    expect(box.calls().filter((call) => call.startsWith('gh release create'))).toEqual([])
    const result = box.release()
    expect(result.out).toContain('registry serves 3.1.0')
    expect(result.exitCode).toBe(0)
    expect(box.calls().filter((call) => call.startsWith('gh workflow run'))).toEqual([])
    inOrder(box, [
      `gh release create v3.1.0 --target ${sha}`,
      'lock released',
      'npm view',
      'bump-issues.ts --from v3.0.0 --to v3.1.0',
    ])
  }, 60_000)

  it('refuses a half release whose commit was reverted', () => {
    const box = releaseSandbox()
    box.git('merge -q --ff-only origin/master')
    writeFileSync(join(box.root, 'checkout/packages/basalt-ui/.changes/3.1.0.md'), '## [3.1.0]\n')
    box.git('add -A && git commit -qm "chore: release 3.1.0 [skip ci]"')
    box.git('revert --no-edit HEAD && git push -q origin master')
    writeFileSync(join(box.root, 'no-release'), '')
    const result = box.release()
    expect(result.out).toContain('was reverted')
    expect(result.exitCode).toBe(1)
    expect(box.calls().filter((call) => /gh release create|workflow run/.test(call))).toEqual([])
  }, 60_000)

  it('files nothing when every picture is fresh', () => {
    const box = releaseSandbox()
    box.git('merge -q --ff-only origin/master')
    writeFileSync(join(box.root, 'checkout', box.proof), 'fresh\n')
    box.git('commit -qam "chore: fresh" && git push -q origin master')
    expect(box.release().exitCode).toBe(0)
    expect(published(box)).toHaveLength(1)
    expect(signals(box)).toBe('')
  }, 60_000)

  it('publishes nothing when the notes cannot be rendered after a green dry run', () => {
    const box = releaseSandbox()
    writeFileSync(join(box.root, 'break-notes'), '')
    const result = box.release()
    expect(result.exitCode).toBe(1)
    expect(result.out).toContain('cannot render the release notes')
    expect(published(box)).toEqual([])
  }, 60_000)

  it.each<[string, string[]]>([
    ['none open', []],
    ['the retake Issue open', ['Retake the stale proof pictures']],
  ])(
    'files the retake once over two releases with %s',
    (_, open) => {
      const box = releaseSandbox()
      const issues = join(box.root, 'issues')
      writeFileSync(issues, open.map((title) => `${title}\n`).join(''))
      const first = box.release()
      expect(first.out).toContain(open.length === 0 ? '"filed"' : '"amended"')
      box.git('pull -q --ff-only origin master')
      const second = box.release()
      expect(second.exitCode).toBe(0)
      expect(second.out).toContain('"amended"')
      expect(first.out + second.out).not.toContain('no signal filed')
      expect(readFileSync(issues, 'utf8')).toBe('Retake the stale proof pictures\n')
    },
    120_000,
  )

  it.each(['dropped', 'held'])(
    'warns when intake answers %s',
    (outcome) => {
      const box = releaseSandbox()
      writeFileSync(join(box.root, 'answer-signal'), outcome)
      const result = box.release()
      expect(result.exitCode).toBe(0)
      expect(result.out).toContain('no signal filed')
    },
    60_000,
  )

  it('only warns when the signal cannot be filed', () => {
    const box = releaseSandbox()
    writeFileSync(join(box.root, 'break-signal'), '')
    const result = box.release()
    expect(result.exitCode).toBe(0)
    expect(result.out).toContain('no signal filed')
  }, 60_000)

  it('refuses a proof that no longer matches the package', () => {
    const box = releaseSandbox()
    writeFileSync(join(box.root, 'break-proof'), '')
    const result = box.release()
    expect(result.exitCode).toBe(1)
    expect(result.out).toContain('no longer matches the package')
    expect(published(box)).toEqual([])
  }, 60_000)

  it('dry reports the stale proofs and the missing full run, and changes nothing', () => {
    const box = releaseSandbox()
    box.git('merge -q --ff-only origin/master')
    const result = box.release('dry')
    expect(result.exitCode).toBe(0)
    expect(result.out).toContain('files a signal naming `make proofs`')
    expect(result.out).toContain('dashboard: its route changed')
    expect(result.out).toContain('runs the full CI')
    expect(box.calls().filter((call) => /ci\.yml|signal file/.test(call))).toEqual([])
    expect(landing(box)).toEqual([])
  }, 60_000)

  it.each<[string, string[]]>([
    ['CI', ['workflow run ci.yml']],
    ['Make Release', ['workflow run Make Release']],
  ])(
    'stops with a sentence when the %s runs cannot be listed before it starts one',
    (workflow, never) => {
      const box = releaseSandbox()
      writeFileSync(join(box.root, 'unlisted'), workflow)
      const result = box.release()
      expect(result.exitCode).toBe(1)
      expect(result.out).toContain(`cannot list the '${workflow}' runs`)
      for (const call of never) expect(box.calls().join('\n')).not.toContain(call)
    },
    60_000,
  )

  it('publishes nothing when the publish runs cannot be listed before the publish', () => {
    const box = releaseSandbox()
    // the first listing is the wait for the release before, which retries on its own
    writeFileSync(join(box.root, 'unlisted-second-publish'), '')
    const result = box.release()
    expect(result.exitCode).toBe(1)
    expect(result.out).toContain("cannot list the 'Publish to npm' runs")
    expect(published(box)).toEqual([])
  }, 60_000)

  it('keeps asking when a listing fails while it waits for the new run', () => {
    const box = releaseSandbox()
    writeFileSync(join(box.root, 'flaky-list'), '')
    const result = box.release()
    expect(result.exitCode).toBe(0)
    expect(result.out).toContain('registry serves 3.1.0')
  }, 60_000)

  it('says what is missing when the dry run log holds no version', () => {
    const box = releaseSandbox()
    writeFileSync(join(box.root, 'no-version'), '')
    const result = box.release()
    expect(result.exitCode).toBe(1)
    expect(result.out).toContain('could not read the next version out of the dry run')
    expect(published(box)).toEqual([])
  }, 60_000)

  it('publishes nothing when a merge it never judged lands on master during the run', () => {
    const box = releaseSandbox()
    writeFileSync(join(box.root, 'foreign-merge'), '')
    // wrapped by the caller: the full run is waited for inside the window
    const result = box.wrapped('scripts/release.sh')
    expect(result.exitCode).toBe(1)
    expect(result.out).toContain('moved during the release')
    expect(published(box)).toEqual([])
  }, 60_000)
})

describe('before the merge line', () => {
  const asked = (box: Sandbox): string[] =>
    box.calls().filter((call) => call.startsWith('factory merge-lock'))
  const dispatched = (box: Sandbox): string[] =>
    box.calls().filter((call) => call.startsWith('gh workflow run ci.yml'))

  it.each<[string, string]>([
    ['break-notes', 'cannot render the release notes'],
    ['break-proof', 'no longer matches the package'],
  ])(
    'refuses %s without asking for the lock',
    (flag, message) => {
      const box = releaseSandbox()
      writeFileSync(join(box.root, flag), '')
      const result = box.release()
      expect(result.exitCode).toBe(1)
      expect(result.out).toContain(message)
      expect(asked(box)).toEqual([])
      expect(dispatched(box)).toEqual([])
    },
    60_000,
  )

  it('ends with nothing to release without asking for the lock, leaving the checkout', () => {
    const box = releaseSandbox()
    writeFileSync(join(box.root, 'nothing-next'), '')
    const head = box.git('rev-parse HEAD')
    const result = box.release()
    expect(result.exitCode).toBe(0)
    expect(result.out).toContain('No release')
    expect(asked(box)).toEqual([])
    expect(box.git('rev-parse HEAD')).toBe(head)
    expect(box.git('worktree list').split('\n')).toHaveLength(1)
  }, 60_000)

  it('waits for the full run before the lock and starts no second one inside', () => {
    const box = releaseSandbox()
    expect(box.release().exitCode).toBe(0)
    expect(asked(box)).toHaveLength(1)
    expect(dispatched(box)).toHaveLength(1)
    inOrder(box, ['gh workflow run ci.yml', 'factory merge-lock', 'dry_run=true', 'dry_run=false'])
  }, 60_000)

  /** The dispatches of the full run and the asks and releases of the lock, in order. */
  const line = (box: Sandbox): string[] =>
    box.calls().flatMap((call) => {
      if (call.startsWith('gh workflow run ci.yml')) return ['ci']
      if (call.startsWith('factory merge-lock')) return ['lock']
      return call === 'lock released' ? ['free'] : []
    })

  it('leaves the window when master moved, waits outside and joins again', () => {
    const box = releaseSandbox()
    writeFileSync(join(box.root, 'foreign-merge'), '')
    expect(box.release().exitCode).toBe(0)
    expect(line(box)).toEqual(['ci', 'lock', 'free', 'ci', 'lock', 'free'])
    expect(published(box)).toHaveLength(1)
  }, 60_000)

  it('waits for the full run inside the window the third time', () => {
    const box = releaseSandbox()
    writeFileSync(join(box.root, 'foreign-merge'), '3')
    expect(box.release().exitCode).toBe(0)
    expect(line(box)).toEqual([
      'ci',
      'lock',
      'free',
      'ci',
      'lock',
      'free',
      'ci',
      'lock',
      'ci',
      'free',
    ])
    expect(published(box)).toHaveLength(1)
  }, 60_000)

  it('follows the publish with the lock released', () => {
    const box = releaseSandbox()
    expect(box.release().exitCode).toBe(0)
    inOrder(box, ['dry_run=false', 'lock released', 'npm view', 'bump-issues.ts'])
  }, 60_000)

  it('names the later version to the apps when one overtook it before npm served this one', () => {
    const box = releaseSandbox()
    writeFileSync(join(box.root, 'served'), '3.2.0\n')
    expect(box.release().exitCode).toBe(0)
    expect(box.calls()).toContain('bun scripts/bump-issues.ts --from v3.0.0 --to v3.2.0')
  }, 60_000)

  it('releases only once the publish run before has ended', () => {
    const box = releaseSandbox()
    writeFileSync(join(box.root, 'publish'), '4')
    writeFileSync(join(box.root, 'publish-busy'), '')
    // a listing that fails once is asked again, never read as "no run yet"
    writeFileSync(join(box.root, 'publish-unlisted'), '')
    expect(box.release().exitCode).toBe(0)
    inOrder(box, ['gh run view 4 --json status', 'dry_run=false'])
    expect(box.calls().filter((call) => call.startsWith('gh run view 4 '))).toHaveLength(2)
  }, 60_000)

  it('exits 3 on a registry still serving the last version, naming the bump-Issue command', () => {
    const box = releaseSandbox({ registryTimeout: 0 })
    writeFileSync(join(box.root, 'served'), '3.0.0\n')
    const result = box.release()
    expect(result.exitCode).toBe(3)
    expect(result.out).toContain('still propagating')
    expect(result.out).toContain('bun scripts/bump-issues.ts --from v3.0.0 --to v3.1.0')
    expect(box.calls()).toContain('lock released')
  }, 60_000)

  it('starts no full run for a head that has a passed one', () => {
    const box = releaseSandbox()
    const head = box.git('rev-parse origin/master')
    writeFileSync(
      join(box.root, 'ci.json'),
      JSON.stringify([
        {
          databaseId: 7,
          event: 'schedule',
          status: 'completed',
          conclusion: 'success',
          headSha: head,
          displayTitle: `CI full run of ${head}`,
        },
      ]),
    )
    expect(box.release().exitCode).toBe(0)
    expect(dispatched(box)).toEqual([])
    expect(published(box)).toHaveLength(1)
  }, 60_000)

  it('names the full run a dry run would stand on', () => {
    const box = releaseSandbox()
    box.git('pull -q --ff-only origin master')
    const head = box.git('rev-parse HEAD')
    writeFileSync(
      join(box.root, 'ci.json'),
      JSON.stringify([
        {
          databaseId: 7,
          event: 'schedule',
          status: 'completed',
          conclusion: 'success',
          headSha: head,
          displayTitle: `CI full run of ${head}`,
        },
      ]),
    )
    expect(box.release('dry').out).toContain('/actions/runs/7')
  }, 60_000)

  it('asks for no second lock in a run the caller wrapped', () => {
    const box = releaseSandbox()
    const result = box.wrapped('scripts/release.sh')
    expect(result.exitCode).toBe(0)
    expect(asked(box)).toHaveLength(1)
    expect(published(box)).toHaveLength(1)
  }, 60_000)

  it('asks once when the process table does not show the holder of the window', () => {
    const box = releaseSandbox()
    writeFileSync(join(box.root, 'hidden-holder'), '')
    expect(box.release().exitCode).toBe(0)
    expect(asked(box)).toHaveLength(1)
    expect(published(box)).toHaveLength(1)
  }, 60_000)

  it('proofs: nothing stale asks for no lock', () => {
    const box = releaseSandbox()
    box.git('merge -q --ff-only origin/master')
    writeFileSync(join(box.root, 'checkout', box.proof), 'fresh\n')
    box.git('commit -qam "chore: fresh" && git push -q origin master')
    const result = box.proofs()
    expect(result.exitCode).toBe(0)
    expect(result.out).toContain('nothing to retake')
    expect(asked(box)).toEqual([])
  }, 60_000)
})

/** The waits, lock holds, last looks and merges of a run, in order. */
const merging = (box: Sandbox): string[] =>
  box.calls().flatMap((call) => {
    if (call.includes('merge-guard.ts --wait')) return ['wait']
    if (call.includes('merge-guard.ts')) return ['guard']
    if (call.startsWith('factory merge-lock')) return ['lock']
    if (call.startsWith('gh pr merge')) return ['merge']
    return call === 'lock released' ? ['released'] : []
  })

describe('make proofs', () => {
  it('opens the pull request again while GitHub sees no commit', () => {
    const box = releaseSandbox()
    writeFileSync(join(box.root, 'pr-lag'), '')
    expect(box.proofs().exitCode).toBe(0)
    expect(box.calls().filter((call) => call.startsWith('gh pr create'))).toHaveLength(2)
    expectCleanedUp(box)
  }, 60_000)

  it('fails on any other pull request error, at once', () => {
    const box = releaseSandbox()
    writeFileSync(join(box.root, 'pr-broken'), '')
    const result = box.proofs()
    expect(result.exitCode).toBe(1)
    expect(result.out).toContain('something else')
    expect(box.calls().filter((call) => call.startsWith('gh pr create'))).toHaveLength(1)
    expectCleanedUp(box)
  }, 60_000)

  it('retakes the stale pictures and lands them by a pull request, moving no checkout', () => {
    const box = releaseSandbox()
    const head = box.git('rev-parse HEAD')
    const result = box.proofs()
    expect(result.exitCode).toBe(0)
    expect(box.git('log -3 --format=%s origin/master')).toBe(
      'chore: retake the stale proof pictures\ndocs: another merge\nfix: a fix',
    )
    expect(box.git(`show origin/master:${box.proof}`)).toBe('fresh')
    expect(box.git('rev-parse HEAD')).toBe(head)
    expectCleanedUp(box)
    inOrder(box, [
      'bun install --frozen-lockfile',
      'proof.ts --stale',
      'merge-guard.ts --wait',
      'gh pr merge',
    ])
    expect(published(box)).toEqual([])
  }, 60_000)

  it('lands the pictures when another session switches the checkout during the retake', () => {
    const box = releaseSandbox()
    writeFileSync(join(box.root, 'switch-checkout'), '')
    const result = box.proofs()
    expect(result.exitCode).toBe(0)
    expect(box.git('rev-parse --abbrev-ref HEAD')).toBe('other-session')
    expect(box.git('log -1 --format=%s origin/master')).toBe(
      'chore: retake the stale proof pictures',
    )
    expect(box.git(`show origin/master:${box.proof}`)).toBe('fresh')
    expect(box.git('rev-parse other-session')).toBe(box.git('rev-parse origin/master~1'))
    expectCleanedUp(box)
  }, 60_000)

  it('runs while another worktree holds master', () => {
    const box = releaseSandbox()
    box.git('switch -q --detach')
    box.git(`worktree add -q '${join(box.root, 'lead')}' master`)
    const result = box.proofs()
    expect(result.exitCode).toBe(0)
    expect(box.git(`show origin/master:${box.proof}`)).toBe('fresh')
    expectCleanedUp(box)
  }, 60_000)

  it('waits for CI without the merge lock and takes it once, for the merge', () => {
    const box = releaseSandbox()
    expect(box.proofs().exitCode).toBe(0)
    expect(merging(box)).toEqual(['wait', 'lock', 'guard', 'merge', 'released'])
    expectCleanedUp(box)
  }, 60_000)

  it('waits again without the lock after the wait refuses', () => {
    const box = releaseSandbox()
    writeFileSync(join(box.root, 'guard-refuses-once'), '')
    expect(box.proofs().exitCode).toBe(0)
    expect(merging(box)).toEqual(['wait', 'wait', 'lock', 'guard', 'merge', 'released'])
    expectCleanedUp(box)
  }, 60_000)

  it('leaves the lock and rebases when master moved during the wait', () => {
    const box = releaseSandbox()
    writeFileSync(join(box.root, 'guard-merge'), 'foreign.txt')
    expect(box.proofs().exitCode).toBe(0)
    expect(merging(box)).toEqual([
      'wait',
      'lock',
      'released',
      'wait',
      'lock',
      'guard',
      'merge',
      'released',
    ])
    expect(box.git('log -2 --format=%s origin/master')).toBe(
      'chore: retake the stale proof pictures\nfeat: unread',
    )
    expectCleanedUp(box)
  }, 60_000)

  it('aborts a conflicting rebase and closes the pull request', () => {
    const box = releaseSandbox()
    writeFileSync(join(box.root, 'guard-merge'), box.proof)
    const result = box.proofs()
    expect(result.exitCode).toBe(1)
    expect(result.out).toContain('conflict with origin/master')
    expect(box.calls().filter((call) => call.startsWith('gh pr merge'))).toEqual([])
    expect(box.calls().filter((call) => call.startsWith('gh pr close chore/proofs-'))).toHaveLength(
      1,
    )
    expectCleanedUp(box)
  }, 60_000)

  it("closes the pictures' pull request when it cannot be merged", () => {
    const box = releaseSandbox()
    writeFileSync(join(box.root, 'break-guard'), '')
    const result = box.proofs()
    expect(result.exitCode).toBe(1)
    expect(merging(box)).toEqual(['wait', 'wait', 'wait'])
    expectCleanedUp(box)
    expect(box.calls().filter((call) => call.startsWith('gh pr close chore/proofs-'))).toHaveLength(
      1,
    )
  }, 60_000)

  it('refuses a wrapped run with no gh login before it retakes', () => {
    const box = releaseSandbox()
    writeFileSync(join(box.root, 'no-auth'), '')
    const result = box.wrapped('scripts/proofs.sh')
    expect(result.exitCode).toBe(1)
    expect(result.out).toContain('gh is not authenticated')
    expect(landing(box)).toEqual([])
  }, 60_000)

  it('leaves nothing behind when the retake fails', () => {
    const box = releaseSandbox()
    writeFileSync(join(box.root, 'break-retake'), '')
    const result = box.proofs()
    expect(result.exitCode).toBe(1)
    expectCleanedUp(box)
    expect(box.calls().filter((call) => call.startsWith('gh pr create'))).toEqual([])
  }, 60_000)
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

describe('release plugin — nextRelease', () => {
  it.each<[string, string, string]>([
    ['fix: a fix', 'patch', '1.0.1'],
    ['feat: a feature', 'minor', '1.1.0'],
    ['fix: a break\n\nBREAKING CHANGE: gone', 'major', '2.0.0'],
  ])('computes %s as a %s from the last tag', async (message, bump, version) => {
    const repo = released()
    repo.commit(message, `${pkg}/b.ts`)
    expect(await nextRelease(repo.dir)).toEqual({ bump, version })
  })

  it('is nothing when no package commit bumps the version', async () => {
    const repo = released()
    repo.commit('feat: a root feature', 'root.txt')
    repo.commit('chore: a chore', `${pkg}/b.ts`)
    expect(await nextRelease(repo.dir)).toBeUndefined()
  })
})

const root = join(import.meta.dirname, '..')

/** A released repo (tag v1.0.0, entry 1.0.0) wired to the real changie and .changie.yaml, with no fragment yet. */
function withChanges(): Repo {
  const repo = released()
  const changes = join(repo.dir, pkg, '.changes')
  mkdirSync(join(changes, 'unreleased'), { recursive: true })
  writeFileSync(join(repo.dir, '.gitignore'), 'node_modules\n')
  writeFileSync(join(repo.dir, '.changie.yaml'), readFileSync(join(root, '.changie.yaml'), 'utf8'))
  writeFileSync(join(changes, 'header.tpl.md'), '# Changelog\n')
  writeFileSync(
    join(changes, '1.0.0.md'),
    '## [1.0.0](https://github.com/jkrumm/basalt-ui/compare/v0.9.0...v1.0.0) (2026-01-01)\n\n### Added\n\n* The first release.\n',
  )
  mkdirSync(join(repo.dir, 'node_modules/.bin'), { recursive: true })
  symlinkSync(
    realpathSync(join(root, 'node_modules/.bin/changie')),
    join(repo.dir, 'node_modules/.bin/changie'),
  )
  repo.commit('chore: changie')
  return repo
}

/** A fragment as `changie new` writes it. */
function fragment(repo: Repo, name: string, kind: string, body: string): void {
  writeFileSync(
    join(repo.dir, unreleased, `${name}.yaml`),
    `kind: ${kind}\nbody: '${body}'\ntime: 2026-12-03T00:00:00.000000+01:00\n`,
  )
}

const lead = (repo: Repo, text: string): void =>
  writeFileSync(join(repo.dir, unreleased, 'lead.md'), text)

const fragments = (repo: Repo): string[] =>
  readdirSync(join(repo.dir, unreleased)).filter((name) => name.endsWith('.yaml'))

describe('release plugin — notes', () => {
  function withFragments(): Repo {
    const repo = withChanges()
    lead(repo, 'Rows are easier to pick and keep.\n')
    fragment(repo, 'Fixed-1', 'Fixed', 'Rows keep their selection after a sort.')
    fragment(repo, 'Added-1', 'Added', 'Pick rows, see [the rows](../MIGRATING.md#rows).')
    return repo
  }

  it('builds the entry from the fragments, under the heading of the previous tag', () => {
    const notes = generateNotes({}, releaseContext(withFragments()))
    expect(notes).toMatch(
      /^## \[1\.1\.0\]\(https:\/\/github\.com\/jkrumm\/basalt-ui\/compare\/v1\.0\.0\.\.\.v1\.1\.0\) \(\d{4}-\d{2}-\d{2}\)\n/,
    )
    expect(notes).toContain('### Added\n\n* Pick rows, see')
    expect(notes).toContain('### Fixed\n\n* Rows keep their selection after a sort.')
    expect(notes.indexOf('### Added')).toBeLessThan(notes.indexOf('### Fixed'))
    expect(notes).toContain(
      '[the rows](https://github.com/jkrumm/basalt-ui/blob/v1.1.0/packages/basalt-ui/MIGRATING.md#rows)',
    )
  })

  it('lists no commit subjects', () => {
    const repo = withFragments()
    repo.commit('fix: an internal subject nobody should read', `${pkg}/b.ts`)
    const notes = generateNotes({}, releaseContext(repo))
    expect(notes).not.toContain('internal subject')
    expect(notes).not.toContain('<details>')
  })

  it('leaves the fragments in place on a dry run', () => {
    const repo = withFragments()
    const context = { ...releaseContext(repo), options: { dryRun: true } }
    const first = generateNotes({}, context)
    expect(fragments(repo)).toHaveLength(2)
    expect(existsSync(join(repo.dir, `${pkg}/.changes/1.1.0.md`))).toBe(false)
    expect(generateNotes({}, context)).toBe(first)
  })

  it('consumes the fragments, rebuilds CHANGELOG.md and generates the same text after the release commit', () => {
    const repo = withFragments()
    const context = releaseContext(repo)
    const before = generateNotes({}, context)
    prepare({}, context)
    expect(fragments(repo)).toHaveLength(0)
    const entry = readFileSync(join(repo.dir, `${pkg}/.changes/1.1.0.md`), 'utf8')
    expect(entry).toContain('* Rows keep their selection after a sort.')
    const changelog = readFileSync(join(repo.dir, `${pkg}/CHANGELOG.md`), 'utf8')
    expect(changelog.indexOf('## [1.1.0]')).toBeLessThan(changelog.indexOf('## [1.0.0]'))
    expect(changelog).toContain('../MIGRATING.md#rows') // the changelog sits beside MIGRATING.md; only the release body is absolute
    repo.commit('chore: release 1.1.0 [skip ci]')
    expect(generateNotes({}, context)).toBe(before)
  })

  it('puts a lead title on the version heading, its text first, and names the GitHub release by both', async () => {
    const repo = withFragments()
    lead(repo, '# Rows you can pick\n\nRows are now pickable from the keyboard.\n')
    const context = releaseContext(repo)
    const notes = generateNotes({}, context)
    expect(notes.split('\n')[0]).toMatch(
      /^## \[1\.1\.0\]\(\S+\) \(\d{4}-\d{2}-\d{2}\) — Rows you can pick$/,
    )
    expect(notes.split('\n').slice(1).join('\n')).toStartWith(
      'Rows are now pickable from the keyboard.',
    )
    expect(notes).not.toContain('\n# Rows')
    expect(await releaseName(notes)).toBe('v1.1.0 — Rows you can pick')
    prepare({}, context)
    expect(existsSync(join(repo.dir, unreleased, 'lead.md'))).toBe(false)
  })

  it('names an untitled release by its tag', async () => {
    expect(await releaseName(generateNotes({}, releaseContext(withFragments())))).toBe('v1.1.0')
  })

  it('lets a major stand on its lead alone', () => {
    const repo = withChanges()
    lead(repo, '# A new line\n\nWhat 2.0.0 is.\n')
    const notes = generateNotes({}, releaseContext(repo, '2.0.0'))
    expect(notes).toContain('— A new line')
    expect(notes).toContain('What 2.0.0 is.')
  })

  it('refuses a real release with no fragment, and only warns on a dry run', () => {
    const repo = withChanges()
    expect(() => generateNotes({}, releaseContext(repo, '1.0.1'))).toThrow('no fragment')
    expect(() => prepare({}, releaseContext(repo, '1.0.1'))).toThrow('no fragment')
    const warnings: unknown[] = []
    const context = {
      ...releaseContext(repo, '1.0.1'),
      options: { dryRun: true },
      logger: { log: () => {}, warn: (message: unknown) => warnings.push(message) },
    }
    expect(generateNotes({}, context)).toContain('no fragment')
    expect(warnings).toHaveLength(1)
  })

  it('refuses a minor with no lead, only warns on a dry run, and keeps its fragments', () => {
    const repo = withChanges()
    fragment(repo, 'Added-1', 'Added', 'Pick rows.')
    const context = releaseContext(repo)
    expect(() => generateNotes({}, context)).toThrow('lead.md')
    expect(generateNotes({}, { ...context, options: { dryRun: true } })).toContain('lead.md')
    expect(() => renderNotes({ cwd: repo.dir, version: '1.1.0', dryRun: false })).toThrow('lead.md')
    expect(() => prepare({}, context)).toThrow('lead.md')
    expect(fragments(repo)).toHaveLength(1)
  })

  it('opens a minor with an untitled lead under the heading', () => {
    const notes = generateNotes({}, releaseContext(withFragments()))
    const [heading = '', ...rest] = notes.split('\n')
    expect(heading).toMatch(/\(\d{4}-\d{2}-\d{2}\)$/)
    expect(rest.join('\n').trim()).toStartWith('Rows are easier to pick and keep.')
  })

  it('needs no lead for a patch', () => {
    const repo = withChanges()
    fragment(repo, 'Fixed-1', 'Fixed', 'Rows keep their selection.')
    expect(generateNotes({}, releaseContext(repo, '1.0.1'))).toContain('### Fixed')
  })

  it('refuses a patch while a lead is pending, only warns on a dry run, and keeps the lead', () => {
    const repo = withFragments()
    lead(repo, '# Not for a patch\n\nText.\n')
    const context = releaseContext(repo, '1.0.1')
    expect(() => generateNotes({}, context)).toThrow('patch')
    expect(generateNotes({}, { ...context, options: { dryRun: true } })).toContain('patch')
    expect(() => prepare({}, context)).toThrow('patch')
    expect(existsSync(join(repo.dir, unreleased, 'lead.md'))).toBe(true)
    expect(fragments(repo)).toHaveLength(2)
  })
})

describe('the release commit in CI', () => {
  const root = join(import.meta.dirname, '..')
  const read = (path: string) => readFileSync(join(root, path), 'utf8')

  it("carries the apps' stamps and gets CI on its own head", () => {
    const config = read('.releaserc.json')
    expect(config).toContain('&& make sync-self"')
    const { plugins } = JSON.parse(config) as { plugins: [string, { assets?: string[] }][] }
    const assets = plugins.find((plugin) => plugin[0] === '@semantic-release/git')?.[1].assets ?? []
    const committed = (path: string) => assets.some((asset) => new Bun.Glob(asset).match(path))
    const stamps = Bun.spawnSync(['git', 'ls-files', 'apps'], { cwd: root })
      .stdout.toString()
      .split('\n')
      .filter((path) =>
        /(\.basalt\/(budget|manifest)\.json|\.(oxlintrc|stylelintrc)\.basalt\.json|^apps\/[^/]+\/AGENTS\.md|src\/(accents|basalt\.tokens|tokens)\.css|lib\/tokens\.json)$/.test(
          path,
        ),
      )
    expect(stamps.length).toBeGreaterThan(10)
    expect(stamps.filter((path) => !committed(path))).toEqual([])
    // the git plugin force-adds what an asset matches, ignored files too
    expect(committed('apps/playground/node_modules/a/AGENTS.md')).toBe(false)
    expect(committed('apps/playground/.basalt/sources.css')).toBe(false)
    expect(config).not.toContain('[skip ci]')
  })

  it('skips only the isolation hook, which refuses the package and apps/ in one commit', () => {
    const workflow = Bun.YAML.parse(read('.github/workflows/release.yml')) as {
      jobs: { release: { steps: { id?: string; env?: Record<string, string> }[] } }
    }
    const step = workflow.jobs.release.steps.find((entry) => entry.id === 'release')
    expect(step?.env?.LEFTHOOK_EXCLUDE).toBe('isolated-basalt-ui')
    expect(step?.env?.LEFTHOOK).toBeUndefined()
  })
})

describe('the release workspace lock', () => {
  it('updates and commits the workspace version and remains frozen-installable', () => {
    const config = JSON.parse(readFileSync(join(root, '.releaserc.json'), 'utf8')) as {
      plugins: [string, { prepareCmd?: string; assets?: string[] }][]
    }
    const exec = config.plugins.find((plugin) => plugin[0] === '@semantic-release/exec')
    const git = config.plugins.find((plugin) => plugin[0] === '@semantic-release/git')
    if (!exec?.[1].prepareCmd || !git?.[1].assets) throw new Error('release plugins missing')
    expect(git[1].assets).toContain('bun.lock')

    const dir = scratchDir('release-lock-')
    const lock = Bun.JSONC.parse(readFileSync(join(root, 'bun.lock'), 'utf8')) as {
      workspaces: Record<string, unknown>
    }
    // The npm stub the root `overrides` names is no workspace, and the install needs it too.
    for (const workspace of [...Object.keys(lock.workspaces), 'tools/npm-stub']) {
      const path = join(workspace, 'package.json')
      mkdirSync(dirname(join(dir, path)), { recursive: true })
      writeFileSync(join(dir, path), readFileSync(join(root, path)))
    }
    writeFileSync(join(dir, 'bun.lock'), readFileSync(join(root, 'bun.lock')))
    const version = '3.99.99'
    const command = exec[1].prepareCmd.replaceAll('${nextRelease.version}', version)
    // Run the version and lock steps exactly as configured, without building or publishing.
    const prepare = Bun.spawnSync(['sh', '-c', command.split(' && ').slice(0, 2).join(' && ')], {
      cwd: dir,
      stdout: 'pipe',
      stderr: 'pipe',
    })
    expect(prepare.stderr.toString()).not.toContain('error:')
    expect(prepare.exitCode).toBe(0)
    const updated = Bun.JSONC.parse(readFileSync(join(dir, 'bun.lock'), 'utf8')) as {
      workspaces: Record<string, { version?: string }>
    }
    expect(updated.workspaces['packages/basalt-ui']?.version).toBe(version)
    const frozen = Bun.spawnSync(['bun', 'install', '--frozen-lockfile', '--ignore-scripts'], {
      cwd: dir,
      stdout: 'pipe',
      stderr: 'pipe',
    })
    expect(frozen.exitCode).toBe(0)
  }, 60_000)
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
