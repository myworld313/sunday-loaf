// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import App from '../src/App'

const invoke = vi.hoisted(() => vi.fn())
vi.mock('../backend/supabase', () => ({ supabase: { functions: { invoke } } }))
vi.mock('@marsidev/react-turnstile', () => ({
  Turnstile: ({ onSuccess, onExpire }) => (
    <>
      <button type="button" onClick={() => onSuccess('test-token')}>
        Verify
      </button>
      <button type="button" onClick={onExpire}>
        Expire
      </button>
    </>
  ),
}))

let media
beforeEach(() => {
  media = new EventTarget()
  vi.stubGlobal('matchMedia', () => media)
  vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'test')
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
  vi.unstubAllEnvs()
  invoke.mockReset()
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

it('requires a fresh token, preserves failed drafts and clears confirmed messages', async () => {
  const user = visit('/contact/inquiry')
  const send = await screen.findByText('Send message')
  const message = screen.getByLabelText('Message')
  await user.type(screen.getByLabelText('Name'), 'Sam')
  await user.type(screen.getByLabelText('Email'), 'sam@example.com')
  await user.type(message, 'Hello')
  expect(send.disabled).toBe(true)
  await user.click(screen.getByText('Verify'))
  await user.click(screen.getByText('Expire'))
  expect(send.disabled).toBe(true)
  invoke.mockResolvedValueOnce({
    error: new Error(),
    response: Response.json(
      {
        ok: false,
        error: 'invalid_fields',
        fields: { email: 'invalid' },
      },
      { status: 422 },
    ),
  })
  await user.click(screen.getByText('Verify'))
  await user.click(send)
  screen.getByText('Enter a valid email address.')
  expect(message.value).toBe('Hello')
  expect(send.disabled).toBe(true)
  invoke.mockResolvedValueOnce({ data: { ok: true } })
  await user.click(screen.getByText('Verify'))
  await user.click(send)
  expect(invoke).toHaveBeenCalledWith(
    'send-inquiry',
    expect.objectContaining({
      body: { name: 'Sam', email: 'sam@example.com', message: 'Hello', token: 'test-token' },
    }),
  )
  expect(message.value).toBe('')
  screen.getByText(/We received your message/)
})
