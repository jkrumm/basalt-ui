import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { DividedItem, DividedList } from './divided-list'
import { Heading } from './heading'

afterEach(cleanup)

describe('DividedList', () => {
  test('is a named list of rows that hold any node', () => {
    render(
      <DividedList label="Notes">
        <DividedItem>
          <a href="/one">One</a>
        </DividedItem>
        <DividedItem>Two</DividedItem>
      </DividedList>,
    )
    expect(screen.getByRole('list', { name: 'Notes' }).tagName).toBe('UL')
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getByRole('link', { name: 'One' })).toBeDefined()
  })

  test('is an ol when the order means something', () => {
    render(
      <DividedList label="Attempts" ordered>
        <DividedItem>First</DividedItem>
      </DividedList>,
    )
    expect(screen.getByRole('list', { name: 'Attempts' }).tagName).toBe('OL')
  })
})

describe('Heading', () => {
  test('is the level asked for, with its id and any node', () => {
    render(
      <Heading level={3} id="case">
        <a href="/case">Which one?</a>
      </Heading>,
    )
    expect(screen.getByRole('heading', { level: 3, name: 'Which one?' }).id).toBe('case')
    expect(screen.getByRole('link', { name: 'Which one?' })).toBeDefined()
  })
})
