import type { Format } from '../format'
import type { BasaltMessages } from './index'

/** The strings of `OrderGraph`: the heading of the unlinked steps and what a reader is told. */
export type OrderMessages = Record<'order.alone' | 'order.decides', string> &
  Record<'order.waitsOn' | 'order.after', (f: Format, names: string) => string> &
  Record<'order.steps', (f: Format, count: number) => string> &
  Record<'order.hangs', (f: Format, name: string, more: number) => string>

export const order = {
  'order.alone': 'Wait for nothing and hold nothing back',
  'order.decides': 'Decides the end',
  'order.waitsOn': (_f, names) => `Waits on ${names}`,
  'order.after': (_f, names) => `after ${names}`,
  'order.steps': (f, count) => (count === 1 ? '1 step' : `${f.number(count)} steps`),
  'order.hangs': (f, name, more) =>
    more > 0
      ? `The end hangs on ${name} and ${f.number(more)} after it`
      : `The end hangs on ${name}`,
} satisfies Partial<BasaltMessages>
