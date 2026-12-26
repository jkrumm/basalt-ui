import { describe, expect, test } from 'bun:test'
import { BINARY, CHANGE, EMPTY_FILE, RENAME, bigPatch } from './fixtures.test-support'
import { MAX_PATCH_BYTES, patchKind } from './patch-kind'

describe('patchKind', () => {
  test('a changed file is drawn', () => {
    expect(patchKind(CHANGE)).toMatchObject({ kind: 'diff' })
    expect(patchKind(bigPatch(2))).toMatchObject({ kind: 'diff' })
  })

  test('a binary file, textual or git binary', () => {
    expect(patchKind(BINARY)).toEqual({ kind: 'binary', name: 'logo.png' })
    expect(patchKind('diff --git a/a.bin b/a.bin\nGIT binary patch\nliteral 3\n')).toEqual({
      kind: 'binary',
      name: 'a.bin',
    })
  })

  test('a content line that reads like the binary marker stays a diff', () => {
    expect(
      patchKind(`--- a/x\n+++ b/x\n@@ -1 +1 @@\n-a\n+Binary files a and b differ\n`).kind,
    ).toBe('diff')
  })

  test('an empty file, an empty text and a mode change', () => {
    expect(patchKind(EMPTY_FILE)).toEqual({ kind: 'empty', name: '.gitkeep' })
    expect(patchKind('')).toEqual({ kind: 'empty', name: '' })
    expect(patchKind('diff --git a/run.sh b/run.sh\nold mode 100644\nnew mode 100755\n').kind).toBe(
      'empty',
    )
  })

  test('a rename without content, paths with spaces kept', () => {
    expect(patchKind(RENAME)).toEqual({
      kind: 'renamed',
      from: 'src/old name.ts',
      to: 'src/new name.ts',
    })
  })

  test('a rename keeps a top-level folder named a or b', () => {
    const patch = 'diff --git a/b/x.ts b/b/y/x.ts\nrename from b/x.ts\nrename to b/y/x.ts\n'
    expect(patchKind(patch)).toEqual({ kind: 'renamed', from: 'b/x.ts', to: 'b/y/x.ts' })
  })

  test('a rename with changes is drawn', () => {
    expect(
      patchKind(`${RENAME.replace('100%', '90%')}--- a/x\n+++ b/y\n@@ -1 +1 @@\n-a\n+b\n`).kind,
    ).toBe('diff')
  })

  test('over 200 KB, counted in bytes', () => {
    const head = '--- a/x\n+++ b/x\n@@ -0,0 +1 @@\n+'
    expect(patchKind(head + 'a'.repeat(MAX_PATCH_BYTES - head.length)).kind).toBe('diff')
    expect(patchKind(head + 'a'.repeat(MAX_PATCH_BYTES - head.length + 1)).kind).toBe('too-large')
    expect(patchKind(head + 'ü'.repeat(MAX_PATCH_BYTES / 2)).kind).toBe('too-large')
  })
})
