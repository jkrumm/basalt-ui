import { describe, expect, test } from 'bun:test'

/** The failure message of a matcher that got a DOM node (tests/setup/dom.ts keeps it short). */
function failureOf(run: () => void): string {
  try {
    run()
  } catch (error) {
    return (error as Error).message
  }
  throw new Error('the matcher passed')
}

describe('a DOM node in a failed matcher', () => {
  test('prints as its markup, not as the object graph behind it', () => {
    document.body.innerHTML = '<div id="overlay"><span>open</span></div>'
    const node = document.getElementById('overlay')
    const message = failureOf(() => expect(node).toBeNull())
    expect(message).toContain('<div id="overlay">')
    expect(message).not.toContain('<span>')
    expect(message.length).toBeLessThan(500)
  })

  test('stays one line when the node is large, so a polling waitFor stays cheap', () => {
    document.body.innerHTML = `<ul>${'<li>row</li>'.repeat(500)}</ul>`
    const message = failureOf(() => expect(document.querySelector('ul')).toBeNull())
    expect(message).toContain('<ul>')
    expect(message).not.toContain('<li>')
    expect(message.length).toBeLessThan(500)
  })
})
