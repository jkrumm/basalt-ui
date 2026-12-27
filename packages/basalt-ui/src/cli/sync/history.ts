/**
 * The digests the committed manifest has ever recorded per managed path. A pull brings the newer
 * manifest but not the gitignored files it describes, so a file an earlier version placed matches
 * neither the render nor the recorded digest; git history still says `sync` wrote it. No git, a
 * shallow clone or an uncommitted manifest yields nothing, and the file stays `edited`.
 */
import { spawnSync } from 'node:child_process'

import { MANIFEST_PATH } from '../manifest'

const ENTRY = /^[+-]\s*"([^"]+)":\s*"([0-9a-f]{64})",?\s*$/gm

function readDigests(root: string): Map<string, Set<string>> {
  // A git hook exports these for its own repository; `-C root` has to decide.
  const env = { ...process.env }
  delete env['GIT_DIR']
  delete env['GIT_WORK_TREE']
  delete env['GIT_INDEX_FILE']
  const args = ['log', '--all', '-p', '-U0', '--no-color', '--no-ext-diff', '--no-textconv']
  const run = spawnSync('git', ['-C', root, ...args, '--format=', '--', MANIFEST_PATH], {
    encoding: 'utf8',
    env,
    maxBuffer: 64 * 1024 * 1024,
  })
  const digests = new Map<string, Set<string>>()
  if (run.status !== 0) return digests
  for (const [, path, digest] of run.stdout.matchAll(ENTRY)) {
    const seen = digests.get(path as string) ?? new Set<string>()
    digests.set(path as string, seen.add(digest as string))
  }
  return digests
}

/** Whether `digest` was ever committed for `path`; git runs once, on the first question. */
export function everRecorded(root: string): (path: string, digest: string) => boolean {
  let digests: Map<string, Set<string>> | null = null
  return (path, digest) => (digests ??= readDigests(root)).get(path)?.has(digest) === true
}
