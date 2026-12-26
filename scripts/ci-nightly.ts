#!/usr/bin/env bun
/**
 * Prints the state of master's newest `nightly-matrix` status: `success` or `failure`. A dispatch that ran the browser suites alone
 * (.github/workflows/ci.yml, "Mark the newest master head") writes its green there only over a `success`: it did not run the static
 * jobs and the unit suite, so it heals no red night. Exits 1 with the reason when the state cannot be read.
 *
 * The status stands on the commit that was master's tip when it was written, so the first commit from the tip back that has one
 * has the newest. A day of master is several hundred commits.
 *
 * `bun scripts/ci-nightly.ts` reads GITHUB_REPOSITORY, GITHUB_REF_NAME and gh's token.
 */
import { spawnSync } from 'node:child_process'

const PAGES = 10

export interface Page {
  /** the state of the commits that have one, newest commit first */
  states: string[]
  /** the cursor of the next page, null on the last one */
  next: string | null
}

/** The newest state, in lower case, or why there is none. */
export function newestState(
  page: (after: string | null) => Page | null,
): { state: string } | { unknown: string } {
  let after: string | null = null
  for (let read = 0; read < PAGES; read++) {
    const found = page(after)
    if (found === null) return { unknown: "master's statuses cannot be read" }
    const [state] = found.states
    if (state) return { state: state.toLowerCase() }
    if (found.next === null) break
    after = found.next
  }
  return { unknown: 'no recent commit of master has a nightly-matrix status' }
}

const QUERY = `query($owner: String!, $name: String!, $ref: String!, $after: String) {
  repository(owner: $owner, name: $name) { object(expression: $ref) { ... on Commit {
    history(first: 100, after: $after) {
      pageInfo { endCursor hasNextPage }
      nodes { status { context(name: "nightly-matrix") { state } } }
    }
  } } }
}`

interface Answer {
  data?: {
    repository?: {
      object?: {
        history?: {
          pageInfo: { endCursor: string | null; hasNextPage: boolean }
          nodes: { status: { context: { state: string } | null } | null }[]
        }
      } | null
    } | null
  }
}

function readPage(repo: string, ref: string, after: string | null): Page | null {
  const [owner = '', name = ''] = repo.split('/')
  const fields = { query: QUERY, owner, name, ref, ...(after === null ? {} : { after }) }
  const args = Object.entries(fields).flatMap(([key, value]) => ['-f', `${key}=${value}`])
  const out = spawnSync('gh', ['api', 'graphql', ...args], { encoding: 'utf8' })
  if (out.status !== 0) return null
  const history = (JSON.parse(out.stdout) as Answer).data?.repository?.object?.history
  if (!history) return null
  return {
    states: history.nodes.flatMap((node) => node.status?.context?.state ?? []),
    next: history.pageInfo.hasNextPage ? history.pageInfo.endCursor : null,
  }
}

if (import.meta.main) {
  const repo = process.env['GITHUB_REPOSITORY'] ?? ''
  const ref = process.env['GITHUB_REF_NAME'] ?? ''
  const newest = newestState((after) => readPage(repo, ref, after))
  if ('unknown' in newest) {
    console.error(`ci-nightly: ${newest.unknown}`)
    process.exit(1)
  }
  console.log(newest.state)
}
