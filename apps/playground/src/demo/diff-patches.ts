/** The changed files of the `/kit/diff` page, as `git diff` prints them: code, so never translated. */

export const PATCH_TOTAL = `diff --git a/src/orders/total.ts b/src/orders/total.ts
index 1111111..2222222 100644
--- a/src/orders/total.ts
+++ b/src/orders/total.ts
@@ -1,9 +1,11 @@
 import type { Order, OrderLine } from './order'
+import { roundToCents } from './money'
 
-export function total(order: Order): number {
-  return order.lines.reduce((sum, line) => sum + line.price, 0)
+export function total(order: Order, rate: number = 1): number {
+  const net = order.lines.reduce((sum, line) => sum + lineTotal(line), 0)
+  return roundToCents(net * rate)
 }
 
-export function isEmpty(order: Order): boolean {
+export function hasNoLines(order: Order): boolean {
   return order.lines.length === 0
 }
@@ -34,6 +36,7 @@ export function hasNoLines(order: Order): boolean {
 function lineTotal(line: OrderLine): number {
-  return line.price * line.count
+  const discount = line.discount ?? 0
+  return line.price * line.count - discount
 }
 
 export const EMPTY_ORDER: Order = { id: '', lines: [] }
`

export const PATCH_CONFIG = `diff --git a/config/app.yaml b/config/app.yaml
index 3333333..4444444 100644
--- a/config/app.yaml
+++ b/config/app.yaml
@@ -1,5 +1,5 @@
 name: inventory
-description: The stock of the warehouse, read every morning by the people who pack the orders of the day.
+description: The stock of both warehouses, read every morning by the people who pack and ship the orders of the day.
 retries: 3
-timeout: 10s
+timeout: 30s
 region: eu-central
`

export const PATCH_BINARY = `diff --git a/assets/logo.png b/assets/logo.png
index 5555555..6666666 100644
Binary files a/assets/logo.png and b/assets/logo.png differ
`

export const PATCH_RENAME = `diff --git a/src/orders/ship.ts b/src/shipping/ship.ts
similarity index 100%
rename from src/orders/ship.ts
rename to src/shipping/ship.ts
`

export const PATCH_EMPTY = `diff --git a/src/shipping/.gitkeep b/src/shipping/.gitkeep
new file mode 100644
index 0000000..e69de29
`
