// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

// jsdom never downloads scripts, so each test says when Cloudflare's script arrives.
let showSpamCheck
let turnstile
let onChange
let box

beforeEach(async () => {
  vi.resetModules()
  vi.useFakeTimers()
  vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'test-site-key')
  document.head.innerHTML = ''
  box = document.createElement('div')
  onChange = vi.fn()
  turnstile = { render: vi.fn(() => 'widget-1'), reset: vi.fn(), remove: vi.fn() }
  ;({ showSpamCheck } = await import('../src/lib/turnstile'))
})
afterEach(() => {
  delete window.turnstile
  vi.useRealTimers()
  vi.unstubAllEnvs()
})

const scripts = () => document.head.querySelectorAll('script')
const settle = () => vi.advanceTimersByTimeAsync(0)
async function scriptArrives() {
  window.turnstile = turnstile
  scripts()[0].dispatchEvent(new Event('load'))
  await settle()
}
const options = () => turnstile.render.mock.calls[0][1]

it('reports the token, and waits again when it expires or is reset', async () => {
  const widget = showSpamCheck(box, onChange)
  await scriptArrives()
  options().callback('token-1')
  expect(onChange).toHaveBeenLastCalledWith({ status: 'ready', token: 'token-1' })
  options()['expired-callback']()
  expect(onChange).toHaveBeenLastCalledWith({ status: 'waiting' })
  options().callback('token-2')
  widget.reset()
  expect(onChange).toHaveBeenLastCalledWith({ status: 'waiting' })
  expect(turnstile.reset).toHaveBeenCalledWith('widget-1')
  options()['error-callback']()
  expect(onChange).toHaveBeenLastCalledWith({ status: 'failed' })
})

it('survives the StrictMode double mount with one script and one widget', async () => {
  showSpamCheck(box, onChange).remove()
  const widget = showSpamCheck(box, onChange)
  expect(scripts()).toHaveLength(1)
  await scriptArrives()
  expect(turnstile.render).toHaveBeenCalledTimes(1)
  widget.remove()
  expect(turnstile.remove).toHaveBeenCalledExactlyOnceWith('widget-1')
})

it.each([
  [272, 'compact'],
  [342, 'flexible'],
])('fits a box %ipx wide with the %s size', async (width, size) => {
  Object.defineProperty(box, 'clientWidth', { value: width })
  showSpamCheck(box, onChange)
  await scriptArrives()
  expect(options().size).toBe(size)
})

it('fails when the script is blocked, and tries again on the next mount', async () => {
  showSpamCheck(box, onChange)
  scripts()[0].dispatchEvent(new Event('error'))
  await settle()
  expect(onChange).toHaveBeenLastCalledWith({ status: 'failed' })
  expect(scripts()).toHaveLength(0)
  showSpamCheck(box, onChange)
  expect(scripts()).toHaveLength(1)
})

it('starts a fresh load on retry even if the first script never responds', async () => {
  const first = showSpamCheck(box, onChange)
  const stalled = scripts()[0]
  await vi.advanceTimersByTimeAsync(10_000)
  expect(onChange).toHaveBeenLastCalledWith({ status: 'failed' })
  first.remove()

  const retry = showSpamCheck(box, onChange)
  const fresh = [...scripts()].find((script) => script !== stalled)
  expect(fresh).toBeDefined()
  window.turnstile = turnstile
  fresh.dispatchEvent(new Event('load'))
  await settle()
  options().callback('retry-token')
  expect(onChange).toHaveBeenLastCalledWith({ status: 'ready', token: 'retry-token' })
  expect(turnstile.render).toHaveBeenCalledTimes(1)
  retry.remove()
})

it('fails after 10 seconds, and a remount reuses an API that arrived late', async () => {
  const first = showSpamCheck(box, onChange)
  await vi.advanceTimersByTimeAsync(10_000)
  expect(onChange).toHaveBeenLastCalledWith({ status: 'failed' })
  first.remove()
  window.turnstile = turnstile

  const remounted = showSpamCheck(box, onChange)
  await settle()
  expect(scripts()).toHaveLength(1)
  expect(turnstile.render).toHaveBeenCalledTimes(1)
  options().callback('late-token')
  expect(onChange).toHaveBeenLastCalledWith({ status: 'ready', token: 'late-token' })
  remounted.remove()
})

it('fails when the script loads but shows nothing', async () => {
  turnstile.render.mockReturnValue(undefined)
  showSpamCheck(box, onChange)
  await scriptArrives()
  expect(onChange).toHaveBeenLastCalledWith({ status: 'failed' })
})

it('fails without loading anything when the site key is missing', async () => {
  vi.stubEnv('VITE_TURNSTILE_SITE_KEY', '')
  showSpamCheck(box, onChange)
  await settle()
  expect(onChange).toHaveBeenLastCalledWith({ status: 'failed' })
  expect(scripts()).toHaveLength(0)
})
