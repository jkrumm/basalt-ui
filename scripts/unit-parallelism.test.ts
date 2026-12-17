import { describe, expect, test } from 'bun:test'

import {
  DEFAULT_PEAK_MIB,
  MAX_PARALLEL,
  longestFirst,
  parallelism,
  MAC_RESIDENT_FACTOR,
  peakBudgetMib,
  pickNext,
  residentMib,
} from './unit-parallelism'

describe('parallelism', () => {
  test('no grant is the serial default', () => {
    expect(parallelism({})).toBe(1)
    expect(parallelism({ FACTORY_STEP_CORES: '', FACTORY_STEP_MEM_MIB: 'many' })).toBe(1)
    expect(parallelism({ FACTORY_STEP_CORES: '0', FACTORY_STEP_MEM_MIB: '-4' })).toBe(1)
  })

  test("UNIT_WIDTH sets it without a grant, and a step host's grant wins over it", () => {
    expect(parallelism({ UNIT_WIDTH: '3' })).toBe(3)
    expect(parallelism({ UNIT_WIDTH: '3', FACTORY_STEP_CORES: '2' })).toBe(2)
    expect(parallelism({ UNIT_WIDTH: '99' })).toBe(MAX_PARALLEL)
  })

  test('the smaller of cores and memory sets it', () => {
    expect(parallelism({ FACTORY_STEP_CORES: '6', FACTORY_STEP_MEM_MIB: '10240' })).toBe(6)
    expect(parallelism({ FACTORY_STEP_CORES: '6', FACTORY_STEP_MEM_MIB: '3072' })).toBe(3)
    expect(parallelism({ FACTORY_STEP_CORES: '2', FACTORY_STEP_MEM_MIB: '10240' })).toBe(2)
  })

  test('one half of a grant sizes it alone', () => {
    expect(parallelism({ FACTORY_STEP_CORES: '4' })).toBe(4)
    expect(parallelism({ FACTORY_STEP_MEM_MIB: '2048' })).toBe(2)
  })

  test('a grant below one process still runs one, a large one is capped', () => {
    expect(parallelism({ FACTORY_STEP_CORES: '1', FACTORY_STEP_MEM_MIB: '512' })).toBe(1)
    expect(parallelism({ FACTORY_STEP_CORES: '64', FACTORY_STEP_MEM_MIB: '65536' })).toBe(
      MAX_PARALLEL,
    )
  })
})

describe('longestFirst', () => {
  const weights = { a: 30, b: 1, c: 2, d: 10 }

  test('starts the group with the most measured seconds first and keeps each group as it is', () => {
    expect(longestFirst([['b', 'c'], ['a'], ['d', 'b']], weights)).toEqual([
      ['a'],
      ['d', 'b'],
      ['b', 'c'],
    ])
  })

  test('weighs a file nobody measured as the median', () => {
    expect(longestFirst([['c'], ['new']], weights)).toEqual([['new'], ['c']])
  })
})

describe('residentMib', () => {
  test('counts an estimate higher on macOS, as is on Linux', () => {
    expect(residentMib(900, 'linux')).toBe(900)
    expect(residentMib(900, 'darwin')).toBe(Math.ceil(900 * MAC_RESIDENT_FACTOR))
  })

  test('two 40-file chunks no longer fit one 2048 MiB budget on macOS', () => {
    const chunk = residentMib(900, 'darwin')
    expect(
      pickNext({ pending: [chunk], runningMib: chunk, budgetMib: 2048, running: 1 }),
    ).toBeNull()
    expect(
      pickNext({
        pending: [chunk],
        runningMib: residentMib(300, 'darwin'),
        budgetMib: 2048,
        running: 1,
      }),
    ).toBe(0)
  })
})

describe('peakBudgetMib', () => {
  test("UNIT_WIDTH_PEAK_MIB is the mini's: a step host's grant keeps UNIT_PEAK_MIB", () => {
    const env = { UNIT_PEAK_MIB: '1792', UNIT_WIDTH_PEAK_MIB: '2816' }
    expect(peakBudgetMib(env)).toBe(2816)
    expect(peakBudgetMib({ ...env, FACTORY_STEP_CORES: '4' })).toBe(1792)
  })

  test('defaults to the throughput budget, UNIT_PEAK_MIB overrides', () => {
    expect(peakBudgetMib({})).toBe(DEFAULT_PEAK_MIB)
    expect(peakBudgetMib({ UNIT_PEAK_MIB: 'lots' })).toBe(DEFAULT_PEAK_MIB)
    expect(peakBudgetMib({ UNIT_PEAK_MIB: '16384' })).toBe(16384)
  })
})

describe('pickNext', () => {
  test('nothing pending waits for nothing', () => {
    expect(pickNext({ pending: [], runningMib: 0, budgetMib: 2048, running: 0 })).toBeNull()
  })

  test('a group starts alone whatever it costs', () => {
    expect(pickNext({ pending: [5000, 900], runningMib: 0, budgetMib: 2048, running: 0 })).toBe(0)
  })

  test('the first pending group that fits beside the running ones starts', () => {
    expect(pickNext({ pending: [1700, 900], runningMib: 1100, budgetMib: 2048, running: 1 })).toBe(
      1,
    )
  })

  test('none that fits waits', () => {
    expect(
      pickNext({ pending: [1700, 900], runningMib: 1700, budgetMib: 2048, running: 1 }),
    ).toBeNull()
  })
})
