// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Contact from '../src/pages/Contact'
import { sendInquiry } from '../src/lib/sendInquiry'
import { showSpamCheck } from '../src/lib/turnstile'

// Nothing leaves the test: the spam check passes at once unless a test says otherwise,
// and each test picks the reply.
let spamCheck
vi.mock('../src/lib/turnstile', () => ({
  showSpamCheck: vi.fn((box, onChange) => {
    onChange(spamCheck)
    return { remove() {} }
  }),
}))
vi.mock('../src/lib/sendInquiry', async (importOriginal) => ({
  ...(await importOriginal()),
  sendInquiry: vi.fn(),
}))
Element.prototype.scrollIntoView = () => {} // the test browser doesn't have it
beforeEach(() => {
  spamCheck = { status: 'ready', token: 'test-token' }
})
afterEach(() => {
  cleanup()
  sendInquiry.mockReset()
  showSpamCheck.mockClear()
})

it('shows errors, keeps the text when sending fails, then says it was sent', async () => {
  const user = userEvent.setup()
  render(<Contact />)
  const send = screen.getByRole('button', { name: 'Send message' })

  await user.click(send)
  expect(document.activeElement).toBe(screen.getByLabelText('Name'))
  screen.getByText('Enter your name')
  expect(sendInquiry).not.toHaveBeenCalled()

  await fillIn(user)
  expect(screen.queryByText('Enter your name')).toBeNull()

  sendInquiry.mockResolvedValueOnce({ status: 'failed' })
  await user.click(send)
  await screen.findByText('Your message didn’t send')
  expect(screen.getByLabelText('Message').value).toBe('Two loaves')

  sendInquiry.mockResolvedValueOnce({ status: 'sent' })
  await user.click(send)
  await screen.findByText('Message sent')
  expect(screen.queryByText('Your message didn’t send')).toBeNull()
  expect(sendInquiry).toHaveBeenCalledTimes(2)
})

it('announces the error when Enter is pressed in a box that is already focused', async () => {
  const user = userEvent.setup()
  render(<Contact />)
  await user.click(screen.getByLabelText('Name'))
  await user.keyboard('{Enter}')
  await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Enter your name'))
})

it('does not announce a pending field error after that field is corrected', async () => {
  const user = userEvent.setup()
  render(<Contact />)
  await user.click(screen.getByRole('button', { name: 'Send message' }))
  await user.type(screen.getByLabelText('Name'), 'Sam')
  await new Promise((done) => setTimeout(done, 150))
  expect(screen.getByRole('status').textContent).not.toBe('Enter your name')
})

async function fillIn(user) {
  // user-event doesn't notice when the page empties the form, so clear it here too
  for (const label of ['Name', 'Email address', 'Message']) {
    await user.clear(screen.getByLabelText(label))
  }
  await user.type(screen.getByLabelText('Name'), 'Sam')
  await user.type(screen.getByLabelText('Email address'), 'sam@example.com')
  await user.type(screen.getByLabelText('Message'), 'Two loaves')
}

it('trims all fields before sending and preserves paragraphs inside the message', async () => {
  const user = userEvent.setup()
  render(<Contact />)
  const message = 'Two  loaves\n\nFor Saturday'
  await user.type(screen.getByLabelText('Name'), '  Sam Jones  ')
  await user.type(screen.getByLabelText('Email address'), '  sam@example.com  ')
  await user.click(screen.getByLabelText('Message'))
  await user.paste(' '.repeat(17000) + message + '\n\t ')
  sendInquiry.mockResolvedValueOnce({ status: 'sent' })
  await user.click(screen.getByRole('button', { name: 'Send message' }))
  expect(sendInquiry).toHaveBeenCalledExactlyOnceWith({
    name: 'Sam Jones',
    email: 'sam@example.com',
    message,
    token: 'test-token',
  })
})

it('clears a notice before announcing the same one again', async () => {
  spamCheck = { status: 'waiting' }
  const user = userEvent.setup()
  render(<Contact />)
  await fillIn(user)
  const status = screen.getByRole('status')
  const send = screen.getByRole('button', { name: 'Send message' })
  await user.click(send)
  await waitFor(() => expect(status.textContent).toMatch(/isn’t finished/))
  await user.click(send)
  expect(status.textContent).toBe('')
  await waitFor(() => expect(status.textContent).toMatch(/isn’t finished/))
})

it('keeps the message and warns that it may have arrived when saving is unconfirmed', async () => {
  const user = userEvent.setup()
  render(<Contact />)
  await fillIn(user)
  sendInquiry.mockResolvedValueOnce({ status: 'unconfirmed' })
  await user.click(screen.getByRole('button', { name: 'Send message' }))
  await screen.findByText('We can’t tell if your message sent')
  screen.getByText(/It may have reached us/)
  expect(screen.getByLabelText('Message').value).toBe('Two loaves')
  expect(sendInquiry).toHaveBeenCalledTimes(1)
})

it('never announces an old notice after a newer message', async () => {
  const user = userEvent.setup()
  render(<Contact />)
  await fillIn(user)
  const send = screen.getByRole('button', { name: 'Send message' })
  sendInquiry.mockResolvedValueOnce({ status: 'failed' }).mockResolvedValueOnce({ status: 'sent' })
  await user.click(send)
  await user.click(send) // before the first notice has been announced
  await new Promise((done) => setTimeout(done, 200))
  expect(screen.getByRole('status').textContent).toBe('Message sent. We’ll write back to sam@example.com.')
})

async function sendOne(user) {
  await fillIn(user)
  sendInquiry.mockResolvedValueOnce({ status: 'sent' })
  await user.keyboard('{Tab}{Enter}')
  await screen.findByText('Message sent')
}

it('empties the form, starts a new spam check and keeps focus on Send after sending', async () => {
  const user = userEvent.setup()
  render(<Contact />)
  await sendOne(user)
  for (const label of ['Name', 'Email address', 'Message']) {
    expect(screen.getByLabelText(label).value).toBe('')
  }
  expect(showSpamCheck).toHaveBeenCalledTimes(2)
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Send message' }))
})

it('hides "Message sent" when the visitor types or presses Send again', async () => {
  const user = userEvent.setup()
  render(<Contact />)
  await sendOne(user)
  await user.type(screen.getByLabelText('Name'), 'S')
  expect(screen.queryByText('Message sent')).toBeNull()
  expect(screen.getByRole('status').textContent).toBe('')

  await user.clear(screen.getByLabelText('Name'))
  await sendOne(user)
  await user.click(screen.getByRole('button', { name: 'Send message' }))
  expect(screen.queryByText('Message sent')).toBeNull()
  screen.getByText('Enter your name')
  expect(sendInquiry).toHaveBeenCalledTimes(2)
})

it('shows only the error notice, and keeps the text, when a second send fails', async () => {
  const user = userEvent.setup()
  render(<Contact />)
  await sendOne(user)
  await fillIn(user)
  sendInquiry.mockResolvedValueOnce({ status: 'failed' })
  await user.click(screen.getByRole('button', { name: 'Send message' }))
  await screen.findByText('Your message didn’t send')
  expect(screen.queryByText('Message sent')).toBeNull()
  expect(screen.getByLabelText('Message').value).toBe('Two loaves')
})

it('cancels a pending error when the focused field is corrected after Enter', () => {
  vi.useFakeTimers()
  try {
    render(<Contact />)
    const name = screen.getByLabelText('Name')
    name.focus()
    // Enter submits the form while focus stays on the input.
    fireEvent.submit(name.form)
    expect(name.getAttribute('aria-invalid')).toBe('true')
    fireEvent.change(name, { target: { value: 'Sam' } })
    act(() => { vi.advanceTimersByTime(150) })
    expect(screen.getByRole('status').textContent).toBe('')
  } finally {
    vi.useRealTimers()
  }
})

it('starts a fresh spam check after a definite save failure', async () => {
  const user = userEvent.setup()
  render(<Contact />)
  await fillIn(user)
  sendInquiry.mockResolvedValueOnce({ status: 'save_failed' })
  await user.click(screen.getByRole('button', { name: 'Send message' }))
  await waitFor(() => expect(showSpamCheck).toHaveBeenCalledTimes(2))
})
