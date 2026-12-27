// A filters.custom render whose control keeps its value in useState, not the handle: flagged.
import { useState } from 'react'
import { filters } from 'basalt-ui/controls'
import { Slider } from 'basalt-ui/ui/slider'

export function slot(handle: never) {
  return filters.custom(handle, 'Opacity', () => {
    const [opacity, setOpacity] = useState(0.5)
    return <Slider value={opacity} onValueChange={setOpacity} />
  })
}
