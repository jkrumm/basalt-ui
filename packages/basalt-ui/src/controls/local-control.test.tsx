import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { Input } from '../ui/input'
import { FormField } from './form-field'
import { useLocalControl } from './local-control'

afterEach(cleanup)

function Dialog({ onValue }: { onValue?: (value: string) => void }) {
  const draft = useLocalControl('a')
  onValue?.(draft.useValue()[0])
  return (
    <FormField label="Name" control={draft}>
      {(bind) => <Input {...bind} />}
    </FormField>
  )
}

describe('useLocalControl', () => {
  test('FormField control= reads and writes a value that lives in the component', () => {
    const { getByLabelText } = render(<Dialog />)
    const input = getByLabelText('Name') as HTMLInputElement
    expect(input.value).toBe('a')
    fireEvent.change(input, { target: { value: 'ab' } })
    expect((getByLabelText('Name') as HTMLInputElement).value).toBe('ab')
  })

  test('the dirty dot shows while the value differs from its start', () => {
    const { getByLabelText, container } = render(<Dialog />)
    expect(container.querySelector('[data-slot="field-dirty"]')).toBeNull()
    fireEvent.change(getByLabelText('Name'), { target: { value: 'b' } })
    expect(container.querySelector('[data-slot="field-dirty"]')).not.toBeNull()
  })

  test('the value starts over when the component mounts again', () => {
    const first = render(<Dialog />)
    fireEvent.change(first.getByLabelText('Name'), { target: { value: 'zz' } })
    first.unmount()
    const second = render(<Dialog />)
    expect((second.getByLabelText('Name') as HTMLInputElement).value).toBe('a')
  })
})
