import { expect, spyOn, test } from 'bun:test'

test('the first pass over a grammar waits for a frame, so the plain block paints first', async () => {
  const frames: FrameRequestCallback[] = []
  const rAF = spyOn(globalThis, 'requestAnimationFrame').mockImplementation((callback) => {
    frames.push(callback)
    return frames.length
  })
  try {
    const mod: typeof import('./highlighter') = await import(`./highlighter.ts?paint=${Date.now()}`)
    let html: string | null | undefined
    const done = mod.highlightCode('const x: number = 1', 'ts').then((value) => (html = value))
    while (frames.length === 0) await new Promise((resolve) => setTimeout(resolve))
    expect(html).toBeUndefined()
    rAF.mockRestore()
    frames.shift()?.(0)
    await done
    expect(html).toContain('shiki')
  } finally {
    rAF.mockRestore()
  }
})
