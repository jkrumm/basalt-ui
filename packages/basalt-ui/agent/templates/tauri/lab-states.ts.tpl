/**
 * The app's screen states: each opens a screen with fixed answers and no backend. `make state S=<name>` and
 * `make ui-states` (lab/run.ts) read this file. Name one state per screen, or per condition a screen can be in.
 */
import type { Page } from '@playwright/test'
import { defineStates } from 'basalt-ui/testing'

export const states = defineStates<Page>({
  home: { route: '/', api: {} },
  missing: { route: '/no-such-page', api: {} },
  // The shape of a screen that loads data, to copy: one answer per request, `{ $status: 500 }` for a failure,
  // `{ $pending: true }` for a request that never answers, and an event pushed `after` milliseconds.
  'example-api': {
    route: '/',
    api: { 'GET /api/example': { items: ['one'] } },
    events: [{ after: 200, type: 'ping', data: { at: 'later' } }],
  },
})
