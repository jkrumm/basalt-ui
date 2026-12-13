#!/usr/bin/env bun
/**
 * The Astro-matrix shards must measure every part (.github/workflows/ci.yml, job `astro-matrix`). Each shard job judges the
 * parts it measured (apps/playground-astro/scripts/matrix.ts) and uploads its results.json; this holds their union to the
 * whole matrix: each of the n shards once, all splitting the same registry, no part measured twice, and every part of the
 * registry and of the record (docs/v3/verdicts/astro-matrix.json) measured.
 *
 * Usage: bun scripts/check-astro-shards.ts <dir> --shards <n>
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const RECORD = 'docs/v3/verdicts/astro-matrix.json'

export interface ShardResults {
  shard?: string
  registry?: string[]
  parts: { id: string }[]
}

export interface ShardCheck {
  ok: boolean
  message: string
}

const fail = (message: string): ShardCheck => ({ ok: false, message })

export function checkShards(
  results: readonly ShardResults[],
  shards: number,
  recorded: readonly string[],
): ShardCheck {
  const names = results.map((r) => r.shard ?? '?').toSorted()
  const expected = Array.from({ length: shards }, (_, i) => `${i + 1}/${shards}`).toSorted()
  if (names.join() !== expected.join())
    return fail(`shard results name ${names.join(', ') || 'none'}, expected ${expected.join(', ')}`)
  const registry = results[0]?.registry ?? []
  if (registry.length === 0 || results.some((r) => r.registry?.join() !== registry.join()))
    return fail('the shards disagree on the registry')
  const measured = results.flatMap((r) => r.parts.map((p) => p.id))
  const seen = new Set(measured)
  if (seen.size !== measured.length)
    return fail(`${measured.length - seen.size} parts were measured twice`)
  const missing = [...new Set([...registry, ...recorded])].filter((id) => !seen.has(id))
  if (missing.length > 0) return fail(`not measured: ${missing.join(', ')}`)
  return {
    ok: true,
    message: `${shards} shards measured ${seen.size} parts, the registry has ${registry.length}, the record ${recorded.length}`,
  }
}

if (import.meta.main) {
  const dir = process.argv[2]
  const flag = process.argv.indexOf('--shards')
  const shards = Number(process.argv[flag + 1])
  if (!dir || flag < 0 || !Number.isInteger(shards)) {
    console.error('usage: bun scripts/check-astro-shards.ts <dir> --shards <n>')
    process.exit(2)
  }
  const results = readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((f) => /(^|\/)results\.json$/.test(f))
    .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')) as ShardResults)
  const record = JSON.parse(readFileSync(RECORD, 'utf8')) as { parts: { id: string }[] }
  const result = checkShards(
    results,
    shards,
    record.parts.map((p) => p.id),
  )
  console.log(`check-astro-shards: ${result.message}`)
  process.exit(result.ok ? 0 : 1)
}
