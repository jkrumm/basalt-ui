import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { createRef, StrictMode } from 'react'
import { PhotoStage } from './photo-stage'
import type { PhotoStageControl } from './photo-stage'

// happy-dom lays nothing out: the stage is given a size, so it mounts its picture.
const spies: { mockRestore(): void }[] = []
beforeEach(() => {
  spies.push(
    spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(900),
    spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(600),
  )
})
afterEach(() => {
  cleanup()
  for (const spy of spies.splice(0)) spy.mockRestore()
})

describe('PhotoStage', () => {
  test('the opening flight plays under StrictMode', async () => {
    render(
      <StrictMode>
        <PhotoStage
          frames={[{ id: 'a', ratio: 1.5 }]}
          current="a"
          onCurrentChange={() => {}}
          near={[]}
          src={(id, px) => `/${id}?px=${px}`}
          openFrom={{ x: 100, y: 100, width: 150, height: 100 }}
        />
      </StrictMode>,
    )
    await new Promise((resolve) => requestAnimationFrame(resolve))
    const picture = document.querySelector<HTMLElement>('[data-picture]')!
    expect(picture.style.transform).toContain('scale(')
  })

  test('control zooms to the focus point and brings it to the middle', () => {
    // Under reduced motion the zoom lands at once.
    spies.push(spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList))
    const control = createRef<PhotoStageControl>()
    render(
      <PhotoStage
        frames={[{ id: 'a', ratio: 1.5 }]}
        current="a"
        onCurrentChange={() => {}}
        near={[]}
        src={(id, px) => `/${id}?px=${px}`}
        control={control}
        focus={() => ({ x: 0.2, y: 0.2 })}
      />,
    )
    const picture = document.querySelector<HTMLElement>('[data-picture]')!
    // Where the picture's point (0.2, 0.2) stands on the 900 x 600 stage, filled by it at fit.
    const shown = (): number[] => {
      const [, x, y, scale] = /translate\((.+)px, (.+)px\) scale\((.+)\)/
        .exec(picture.style.transform)!
        .map(Number)
      return [x! + 0.2 * 900 * scale!, y! + 0.2 * 600 * scale!]
    }
    for (const zoom of [() => control.current!.toggle(), () => control.current!.actual()]) {
      act(zoom)
      const [x, y] = shown()
      expect(x).toBeCloseTo(450, 0)
      expect(y).toBeCloseTo(300, 0)
      act(() => control.current!.fit())
      expect(picture.style.transform).toBe('')
    }
  })

  test("a second Escape while the stage zooms back to fit is the app's", async () => {
    const motion = { matches: true }
    spies.push(spyOn(window, 'matchMedia').mockReturnValue(motion as MediaQueryList))
    const control = createRef<PhotoStageControl>()
    render(
      <PhotoStage
        frames={[{ id: 'a', ratio: 1.5 }]}
        current="a"
        onCurrentChange={() => {}}
        near={[]}
        src={(id, px) => `/${id}?px=${px}`}
        control={control}
      />,
    )
    const stage = document.querySelector<HTMLElement>('[data-slot="photo-stage"]')!
    const picture = document.querySelector<HTMLElement>('[data-picture]')!
    act(() => control.current!.actual())
    expect(picture.style.transform).toContain('scale(')
    motion.matches = false

    expect(fireEvent.keyDown(stage, { key: 'Escape' })).toBe(false)
    expect(fireEvent.keyDown(stage, { key: 'Escape' })).toBe(true)
    // The app answers with `close()`, which starts from fit.
    await act(() => control.current!.close())
    expect(picture.style.transform).toBe('')
  })

  test('an empty box, as of a hidden thumbnail, is no flight out or back', async () => {
    const control = createRef<PhotoStageControl>()
    const empty = { x: 0, y: 0, width: 0, height: 0 }
    render(
      <PhotoStage
        frames={[{ id: 'a', ratio: 1.5 }]}
        current="a"
        onCurrentChange={() => {}}
        near={[]}
        src={(id, px) => `/${id}?px=${px}`}
        control={control}
        openFrom={empty}
        closeTo={() => empty}
      />,
    )
    const picture = document.querySelector<HTMLElement>('[data-picture]')!
    expect(picture.style.transform).toBe('')
    await control.current!.close()
    expect(picture.style.transform).toBe('')
  })
})
