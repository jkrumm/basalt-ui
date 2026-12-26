/** Unified diffs of each kind, shared by the diff tests. */
export const CHANGE = `diff --git a/src/sum.ts b/src/sum.ts
index 1111111..2222222 100644
--- a/src/sum.ts
+++ b/src/sum.ts
@@ -1,3 +1,3 @@
 export function sum(a: number, b: number) {
-  return a + b
+  return a + b + 0
 }
`

export const BINARY = `diff --git a/logo.png b/logo.png
index 1111111..2222222 100644
Binary files a/logo.png and b/logo.png differ
`

export const EMPTY_FILE = `diff --git a/.gitkeep b/.gitkeep
new file mode 100644
index 0000000..e69de29
`

export const RENAME = `diff --git a/src/old name.ts b/src/new name.ts
similarity index 100%
rename from src/old name.ts
rename to src/new name.ts
`

/** A patch with `changed` removed and `changed` added lines. */
export function bigPatch(changed: number): string {
  const lines = (sign: string, value: number): string =>
    Array.from({ length: changed }, (_, i) => `${sign}let v${i} = ${value}`).join('\n')
  return `--- a/big.ts
+++ b/big.ts
@@ -1,${changed} +1,${changed} @@
${lines('-', 1)}
${lines('+', 2)}
`
}
