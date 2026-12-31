import { cleanup, render } from '@testing-library/react'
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
