// src/queries/services.ts: the rows of the dashboard table, one per service.
import type { Tone } from 'basalt-ui/cards'

export type Service = {
  id: string
  name: string
  owners: string[]
  labels: string[]
  slo: number
  sloTarget: number
  checks: number
  checkStates: { label: string; tone: Tone }[]
  runs: { value: number; tone: Tone }[]
  days: { tone: Tone }[]
  trend: number[]
  spendDelta: number
  due: string
}
