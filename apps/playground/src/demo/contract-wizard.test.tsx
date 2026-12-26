/** The kit's contract wizard keeps a half-filled draft, which its submit schema would refuse. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { BasaltProvider } from 'basalt-ui'
import { afterEach, expect, test } from 'bun:test'
import { ContractWizard } from '../routes/kit/forms/-contract-wizard'
import { WordsProvider } from './words-provider'

afterEach(() => {
  cleanup()
  localStorage.clear()
})

test('a draft with one letter in one field survives a reload', async () => {
  const open = async (): Promise<HTMLInputElement> => {
    render(
      <WordsProvider>
        <BasaltProvider>
          <ContractWizard />
        </BasaltProvider>
      </WordsProvider>,
    )
    fireEvent.click(await screen.findByRole('button', { name: 'New contract' }))
    return screen.findByLabelText<HTMLInputElement>(/^Customer/)
  }
  fireEvent.change(await open(), { target: { value: 'A' } })
  cleanup()
  expect((await open()).value).toBe('A')
})
