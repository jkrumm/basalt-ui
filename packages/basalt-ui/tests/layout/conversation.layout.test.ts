/**
 * `Conversation` in real Chrome at phone width: 500 messages with tables and code.
 */
import { afterAll, beforeAll, describe } from 'bun:test'
import { conversationDocument, conversationScenarios } from './conversation-scenarios'
import { CLOSE_BUDGET_MS, PHONE, closeLayoutSuite, initLayoutSuite, openDocument } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

let html = ''
beforeAll(async () => {
  if (ready) html = await conversationDocument()
}, 120_000)

layout('conversation in Chromium', () => {
  conversationScenarios(
    async () => (await openDocument(html, PHONE, { pointer: 'coarse' })).raw,
    'chromium',
  )
})
