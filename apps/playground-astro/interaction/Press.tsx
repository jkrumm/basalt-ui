import { useState } from 'react'

export function Press() {
  const [count, setCount] = useState(0)
  return (
    <button type="button" onClick={() => setCount((n) => n + 1)}>{`Pressed ${count} times`}</button>
  )
}
