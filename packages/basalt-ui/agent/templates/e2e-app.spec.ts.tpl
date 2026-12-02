import { expect, test } from '@playwright/test'
import { expectShellInvariants, quality } from 'basalt-ui/testing'

test('the home page is accessible and the shell holds its frame', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/')
  await quality.axe(page)
  await expectShellInvariants(page)
  expect(errors).toEqual([])
})
