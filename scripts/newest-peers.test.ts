import { describe, expect, it } from 'bun:test'

import { moveManifest, newestInRange, rangesOf } from './newest-peers'

const versions = ['4.3.4', '4.3.5', '4.3.6', '4.4.0', '5.0.0', '5.1.0-beta.1']

describe('newestInRange', () => {
  it('takes the newest version a caret admits', () => {
    expect(newestInRange(versions, '^4.3.5')).toBe('4.4.0')
  })

  it('stays inside a tilde', () => {
    expect(newestInRange(versions, '~4.3.5')).toBe('4.3.6')
  })

  it('holds an exact pin', () => {
    expect(newestInRange(versions, '4.3.5')).toBe('4.3.5')
  })

  it('skips a prerelease and reads an or-range', () => {
    expect(newestInRange(versions, '^4 || ^5')).toBe('5.0.0')
  })

  it('takes a prerelease the range names, pinned or newer', () => {
    const betas = ['0.1.0-beta.9', '0.1.0-beta.10', '0.2.0-beta.1']
    expect(newestInRange(betas, '0.1.0-beta.9')).toBe('0.1.0-beta.9')
    expect(newestInRange(betas, '^0.1.0-beta.9')).toBe('0.1.0-beta.10')
  })

  it('is null when nothing fits', () => {
    expect(newestInRange(versions, '^6.0.0')).toBeNull()
  })
})

describe('rangesOf', () => {
  it('moves the engines with the peers, so an engine release is seen without an app', () => {
    expect(
      rangesOf({ dependencies: { engine: '~1.0.0' }, peerDependencies: { react: '^19' } }),
    ).toEqual({ engine: '~1.0.0', react: '^19' })
  })
})

describe('moveManifest', () => {
  const newest = new Map([['engine', '1.0.5']])
  const manifest = () => ({
    dependencies: { engine: '~1.0.0' },
    devDependencies: { engine: '1.0.0' },
  })

  it("keeps basalt-ui's shipped ranges and moves its other fields", () => {
    const moved = manifest()
    moveManifest(moved, newest, 'dependencies')
    expect(moved).toEqual({
      dependencies: { engine: '~1.0.0' },
      devDependencies: { engine: '1.0.5' },
    })
  })

  it('moves every field of an app manifest and names each move', () => {
    const moved = manifest()
    expect(moveManifest(moved, newest, null)).toEqual([
      'engine ~1.0.0 -> 1.0.5',
      'engine 1.0.0 -> 1.0.5',
    ])
  })
})
