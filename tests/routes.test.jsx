// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import App from '../src/App'

let media
beforeEach(() => {
  media = new EventTarget()
  vi.stubGlobal('matchMedia', () => media)
  // jsdom versions without native modal support still exercise the dialog calls.
  HTMLDialogElement.prototype.showModal ??= function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close ??= function () {
    this.open = false
  }
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function visit(path) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
  return userEvent.setup()
}

it('recovers from an unknown URL', async () => {
  const user = visit('/missing')
  screen.getByRole('heading', { name: /404/ })
  await user.click(screen.getByText('Back to Sunday Loaf'))
  screen.getByRole('heading', { name: 'Sunday Loaf' })
})

it('closes the mobile menu on navigation and at the desktop breakpoint', async () => {
  const user = visit('/')
  const open = screen.getByLabelText('Open menu')
  await user.click(open)
  const dialog = screen.getByRole('dialog')
  await user.click(within(dialog).getByText('About'))
  expect(dialog.open).toBe(false)
  screen.getByRole('heading', { name: 'About' })
  await user.click(open)
  expect(dialog.open).toBe(true)
  media.dispatchEvent(new Event('change'))
  expect(dialog.open).toBe(false)
})
