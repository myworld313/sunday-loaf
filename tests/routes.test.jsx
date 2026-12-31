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
  vi.stubGlobal('scrollTo', vi.fn()) // jsdom can't scroll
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
  screen.getByRole('heading', { level: 1, name: 'Freshly baked goods every day' })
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

it('keeps the footer on the page after using one of its links', async () => {
  const user = visit('/missing')
  const footer = screen.getByRole('contentinfo')
  await user.click(within(footer).getByRole('link', { name: 'About' }))
  screen.getByRole('heading', { name: 'About' })
  screen.getByRole('contentinfo')
})

it('starts at the top and focuses the heading when a link opens a page', async () => {
  const user = visit('/')
  expect(window.scrollTo).not.toHaveBeenCalled()
  await user.click(within(screen.getByRole('contentinfo')).getByText('About'))
  expect(window.scrollTo).toHaveBeenCalledWith(0, 0)
  expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'About' }))
})

it('opens and closes each common question on its own', async () => {
  const user = visit('/')
  const first = screen.getByRole('button', { name: 'What if I have a food allergy?' })
  const second = screen.getByRole('button', { name: 'What if my favorite has sold out?' })
  expect(first.getAttribute('aria-expanded')).toBe('true')
  expect(second.getAttribute('aria-expanded')).toBe('false')
  await user.click(second)
  expect(second.getAttribute('aria-expanded')).toBe('true')
  expect(first.getAttribute('aria-expanded')).toBe('true')
  await user.click(second)
  expect(second.getAttribute('aria-expanded')).toBe('false')
})
