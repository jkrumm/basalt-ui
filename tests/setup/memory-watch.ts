/**
 * The thread of the memory ceiling (tests/setup/memory-ceiling.ts): it reads this process's memory four times a second
 * and kills the process past the ceiling. SIGKILL, because the main thread runs no handler by then.
 *
 * On macOS the figure is the physical footprint (`proc_pid_rusage`), which counts compressed and swapped pages: the
 * resident size falls while the kernel compresses a runaway heap, so it can sit far under what the process holds.
 */
import { dlopen, FFIType, ptr } from 'bun:ffi'
import { readFileSync, writeSync } from 'node:fs'
import { workerData } from 'node:worker_threads'

const { ceilingMib } = workerData as { ceilingMib: number }
const INTERVAL_MS = 250

/**
 * The command line, from the kernel: `process.argv` drops the flags, and a worker's names the worker. Linux reads
 * `/proc`, since a slim image ships no `ps`. Read at the start, because once a test is past its timeout bun ends every
 * process spawned under it. It only names the run in the message, so a failed read never stops the watch.
 */
function commandLine(): string {
  try {
    if (process.platform === 'linux')
      return readFileSync('/proc/self/cmdline', 'utf8').replaceAll('\0', ' ').trim()
    return Bun.spawnSync(['ps', '-o', 'command=', '-p', String(process.pid)])
      .stdout.toString()
      .trim()
  } catch {
    return 'unknown'
  }
}
const command = commandLine()

/** `ri_phys_footprint` of `struct rusage_info_v2`: a 16-byte uuid, then 64-bit fields, the footprint the eighth. */
const FOOTPRINT_AT = 16 + 7 * 8
const RUSAGE_INFO_V2 = 2

function darwinFootprint(): () => number {
  const { symbols } = dlopen('/usr/lib/libSystem.B.dylib', {
    proc_pid_rusage: { args: [FFIType.i32, FFIType.i32, FFIType.ptr], returns: FFIType.i32 },
  })
  const buffer = new Uint8Array(512)
  const view = new DataView(buffer.buffer)
  return () =>
    symbols.proc_pid_rusage(process.pid, RUSAGE_INFO_V2, ptr(buffer)) === 0
      ? Number(view.getBigUint64(FOOTPRINT_AT, true))
      : process.memoryUsage.rss()
}

/** Resident plus swapped, from the kernel's status file. */
function linuxFootprint(): number {
  const status = readFileSync('/proc/self/status', 'utf8')
  const kib = (key: string): number =>
    Number(new RegExp(`^${key}:\\s+(\\d+) kB`, 'm').exec(status)?.[1] ?? 0)
  return (kib('VmRSS') + kib('VmSwap')) * 1024
}

const footprint =
  process.platform === 'darwin'
    ? darwinFootprint()
    : process.platform === 'linux'
      ? linuxFootprint
      : () => process.memoryUsage.rss()

setInterval(() => {
  const mib = Math.round(footprint() / 1024 / 1024)
  if (mib <= ceilingMib) return
  try {
    writeSync(
      2,
      [
        `\nmemory-ceiling: this bun test process holds ${mib} MiB, over its ceiling of ${ceilingMib} MiB; killing it.`,
        `memory-ceiling: command: ${command}`,
        'memory-ceiling: usually a test that never yields (an endless render or wait loop), which --timeout cannot stop:',
        'memory-ceiling: run the file with -t one test at a time. The whole suite runs through `make test`, never one process.',
        'memory-ceiling: BASALT_TEST_MEM_CEILING_MIB sets the ceiling, 0 switches it off (docs/validation.md).\n',
      ].join('\n'),
    )
  } finally {
    process.kill(process.pid, 'SIGKILL')
  }
}, INTERVAL_MS)
