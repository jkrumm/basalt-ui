/**
 * Home energy (route /kit/reach/energy): one evening's reading of a house with an EV charger, a
 * dynamic grid tariff and rooftop solar. Hours are counted from midnight of the reading's day, so
 * 25 is 01:00 the next morning; nothing reads the clock, so every figure is fixed.
 */

import type { MessageDescriptor } from '@lingui/core'
import { msg } from '@lingui/core/macro'

/** The reading's day and hour: Sunday 29 Nov 2026, 18:00. */
export const AS_OF = { day: '2026-11-29', hour: 18 } as const

export type PlanHour = { hour: number; charge: number; price: number }
export type PriceHour = { hour: number; price: number }
export type WeekdayKey = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun'
export type SunDay = { key: WeekdayKey; pct: number; today: boolean }

export type EnergyReading = {
  charger: {
    /** Usable battery, kWh. */
    capacity: number
    now: number
    target: number
    /** The cheapest run of hours the plan charges in, and the hour the car must be full. */
    window: readonly [from: number, to: number]
    readyAt: number
    plan: readonly PlanHour[]
  }
  grid: {
    /** Today's hourly price, €/kWh, 0 to 23; the hours from `AS_OF.hour` on are the day-ahead forecast. */
    hours: readonly PriceHour[]
    cheap: readonly [from: number, to: number]
  }
  solar: {
    target: number
    /** The mean share over the seven days before these. */
    before: number
    days: readonly SunDay[]
  }
}

const TODAY_PRICE = [
  0.21, 0.15, 0.13, 0.12, 0.14, 0.17, 0.22, 0.27, 0.29, 0.26, 0.21, 0.18, 0.17, 0.18, 0.2, 0.23,
  0.27, 0.3, 0.33, 0.35, 0.32, 0.27, 0.24, 0.22,
]
/** Tomorrow from 00:00 to 06:00, the day-ahead forecast the charge plan is cut from. */
const NIGHT_PRICE = [0.2, 0.14, 0.12, 0.12, 0.13, 0.17, 0.21]

const CHARGE_BY_HOUR: Readonly<Record<number, number>> = { 25: 58, 26: 72, 27: 86, 28: 100 }

const plan: PlanHour[] = Array.from({ length: 13 }, (_, i) => {
  const hour = 18 + i
  const charge = hour <= 25 ? 58 : (CHARGE_BY_HOUR[hour] ?? 100)
  const price = hour < 24 ? (TODAY_PRICE[hour] ?? 0) : (NIGHT_PRICE[hour - 24] ?? 0)
  return { hour, charge, price }
})

const SHARE: readonly (readonly [WeekdayKey, number])[] = [
  ['Mon', 76],
  ['Tue', 82],
  ['Wed', 64],
  ['Thu', 88],
  ['Fri', 79],
  ['Sat', 69],
  ['Sun', 84],
]

/** The short weekday names the solar chart and its aside draw, by their key. */
export const WEEKDAY_NAMES: Readonly<Record<WeekdayKey, MessageDescriptor>> = {
  Mon: msg`Mon`,
  Tue: msg`Tue`,
  Wed: msg`Wed`,
  Thu: msg`Thu`,
  Fri: msg`Fri`,
  Sat: msg`Sat`,
  Sun: msg`Sun`,
}

export const READING: EnergyReading = {
  charger: { capacity: 77, now: 58, target: 100, window: [25, 28], readyAt: 30, plan },
  grid: {
    hours: TODAY_PRICE.map((price, hour) => ({ hour, price })),
    cheap: [1, 5],
  },
  solar: {
    target: 75,
    before: 72,
    days: SHARE.map(([key, pct], i) => ({ key, pct, today: i === SHARE.length - 1 })),
  },
}

/** The reading a fresh install has: nothing measured yet. */
export const NO_READING: EnergyReading = {
  charger: { ...READING.charger, plan: [] },
  grid: { ...READING.grid, hours: [] },
  solar: { ...READING.solar, days: [] },
}

/** An hour of the reading as a clock time: 25 is 01:00. */
export const clock = (hour: number): string =>
  `${String(Math.floor(hour) % 24).padStart(2, '0')}:${String(Math.round((hour % 1) * 60)).padStart(2, '0')}`

export const mean = (values: readonly number[]): number =>
  values.length === 0 ? 0 : values.reduce((sum, v) => sum + v, 0) / values.length
