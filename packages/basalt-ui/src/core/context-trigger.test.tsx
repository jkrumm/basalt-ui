import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { InfoGlyph } from './info-hint'
import { contextHandlers } from './context-trigger'

afterEach(cleanup)

describe('contextHandlers', () => {
  test("a right click in a definition's panel is the browser's, though the panel sits in the host", () => {
    let opened = 0
    const handlers = contextHandlers(() => ({
      onOpen: () => {
        opened += 1
      },
      disabled: false,
    }))
    render(
      <div data-testid="head">
        <span>Cycle</span>
        <InfoGlyph title="Cycle">Median filed to closed.</InfoGlyph>
      </div>,
    )
    screen.getByTestId('head').addEventListener('contextmenu', handlers.contextmenu)
    fireEvent.contextMenu(screen.getByText('Median filed to closed.'))
    expect(opened).toBe(0)
    fireEvent.contextMenu(screen.getByText('Cycle', { selector: '[data-testid="head"] > span' }))
    expect(opened).toBe(1)
  })

  test.each(['select-content', 'combobox-content', 'autocomplete-content', 'menu-content'])(
    "a right click in a popup is not the host's, though %s sits in it",
    (slot) => {
      let opened = 0
      const handlers = contextHandlers(() => ({
        onOpen: () => {
          opened += 1
        },
        disabled: false,
      }))
      render(
        <div data-testid="card">
          <div data-slot={slot}>
            <span>Berlin</span>
          </div>
        </div>,
      )
      screen.getByTestId('card').addEventListener('contextmenu', handlers.contextmenu)
      fireEvent.contextMenu(screen.getByText('Berlin'))
      expect(opened).toBe(0)
    },
  )
})
