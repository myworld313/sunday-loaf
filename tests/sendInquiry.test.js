import { afterEach, beforeEach, expect, it, vi } from 'vitest'

// Nothing here is real: fetch is a stand-in, so no test reaches the internet.
const inquiry = { name: 'Sam', email: 'sam@example.test', message: 'Rye please', token: 'token' }
const fetchMock = vi.fn()
let logs

beforeEach(() => {
  vi.resetModules()
  vi.stubEnv('VITE_SUPABASE_URL', 'https://database.test')
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_fake')
  vi.stubGlobal('fetch', fetchMock.mockReset())
  logs = ['log', 'warn', 'error'].map((name) => vi.spyOn(console, name).mockImplementation(() => {}))
})
afterEach(() => {
  // Whatever happened, nothing the visitor typed was logged.
  const logged = JSON.stringify(logs.map((log) => log.mock.calls))
  expect(logged).not.toMatch(/Sam|sam@example|Rye/)
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

const load = () => import('../src/lib/sendInquiry')
async function send() {
  const { sendInquiry } = await load()
  return sendInquiry(inquiry)
}

it('sends the fields and the token to the function', async () => {
  fetchMock.mockResolvedValueOnce(Response.json({ ok: true }))
  expect(await send()).toEqual({ status: 'sent' })
  const [url, options] = fetchMock.mock.calls[0]
  expect(url).toBe('https://database.test/functions/v1/send-inquiry')
  expect(options.method).toBe('POST')
  expect(JSON.parse(options.body)).toEqual(inquiry)
  // Any other header would make the browser block the request: the server allows only these.
  const allowed = ['apikey', 'authorization', 'content-type', 'x-client-info']
  expect([...options.headers.keys()].filter((name) => !allowed.includes(name))).toEqual([])
})

it.each([
  [422, 'invalid_fields', { status: 'invalid_fields', fields: { email: 'invalid' } }],
  [403, 'spam_check_failed', { status: 'spam_check_failed' }],
  [503, 'spam_check_unavailable', { status: 'failed' }],
  [504, 'save_unconfirmed', { status: 'unconfirmed' }],
  [500, 'save_failed', { status: 'save_failed' }],
  [500, 'not_configured', { status: 'failed' }],
])('reads the reply behind a %i %s', async (status, error, expected) => {
  const fields = error === 'invalid_fields' ? { email: 'invalid' } : undefined
  fetchMock.mockResolvedValueOnce(Response.json({ ok: false, error, fields }, { status }))
  expect(await send()).toEqual(expected)
})

it.each([
  ['the network fails', () => fetchMock.mockRejectedValueOnce(new TypeError('offline'))],
  ['a web page comes back', () => fetchMock.mockResolvedValueOnce(new Response('<html>'))],
  [
    'an error page comes back',
    () => fetchMock.mockResolvedValueOnce(new Response('<html>', { status: 502 })),
  ],
  [
    'another service answers',
    () => fetchMock.mockResolvedValueOnce(Response.json({ message: 'no' }, { status: 401 })),
  ],
])('is unconfirmed when %s', async (_reason, arrange) => {
  arrange()
  expect(await send()).toEqual({ status: 'unconfirmed' })
})

it('stops waiting when an error reply starts but never finishes', async () => {
  const { sendInquiry } = await load()
  vi.useFakeTimers()
  // Like a real fetch: the status arrives, the body hangs until the signal aborts it.
  fetchMock.mockImplementationOnce(async (_url, { signal }) => {
    const body = new ReadableStream({
      start: (stream) => signal.addEventListener('abort', () => stream.error(signal.reason)),
    })
    return new Response(body, { status: 422 })
  })
  const done = vi.fn()
  const sending = sendInquiry(inquiry).then(done)
  await vi.advanceTimersByTimeAsync(24_999)
  expect(done).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(1)
  await sending
  expect(done).toHaveBeenCalledWith({ status: 'unconfirmed' })
})

it('fails without calling anything when the Supabase settings are missing', async () => {
  vi.stubEnv('VITE_SUPABASE_URL', '')
  expect(await send()).toEqual({ status: 'failed' })
  expect(fetchMock).not.toHaveBeenCalled()
})

it('checks fields exactly the way the server does', async () => {
  // Run the real server function, then compare its answers with ours.
  let handler
  const env = {
    INQUIRY_ALLOWED_ORIGINS: 'https://bakery.test',
    TURNSTILE_SECRET_KEY: 'fake',
    SUPABASE_URL: 'https://database.test',
    SUPABASE_SECRET_KEYS: '{"default":"fake"}',
  }
  vi.stubGlobal('Deno', { serve: (run) => (handler = run), env: { get: (name) => env[name] } })
  await import('../supabase/functions/send-inquiry/index.ts')
  const { checkFields } = await load()

  const good = { name: 'Sam', email: 'sam@example.test', message: 'Rye please' }
  const cases = [
    [good, {}],
    [{ ...good, name: ' ', email: '', message: '\n' }, { name: 'required', email: 'required', message: 'required' }],
    [{ ...good, email: 'sam@bakery' }, { email: 'invalid' }],
    [{ ...good, email: 'jane@example..com' }, { email: 'invalid' }],
    [{ ...good, email: 'jane@.example.com' }, { email: 'invalid' }],
    [{ ...good, email: 'jane@example.com.' }, { email: 'invalid' }],
    [{ ...good, email: '.jane@example.com' }, { email: 'invalid' }],
    [{ ...good, email: 'jane.@example.com' }, { email: 'invalid' }],
    [{ ...good, email: 'jane..doe@example.com' }, { email: 'invalid' }],
    [{ ...good, email: 'jane.doe+order@shop.example.com' }, {}],
    [{ ...good, email: ' sam@example.test ' }, {}],
    [{ ...good, name: ` ${'🍞'.repeat(80)} ` }, {}],
    [{ ...good, name: '🍞'.repeat(81) }, { name: 'too_long' }],
    [{ ...good, email: `${'x'.repeat(249)}@a.co` }, {}],
    [{ ...good, email: `${'x'.repeat(250)}@a.co` }, { email: 'too_long' }],
    [{ ...good, message: '🍞'.repeat(2000) }, {}],
    [{ ...good, message: '🍞'.repeat(2001) }, { message: 'too_long' }],
  ]
  for (const [values, expected] of cases) {
    // No token, so the server stops right after its field checks.
    const response = await handler(
      new Request('https://function.test', {
        method: 'POST',
        headers: { Origin: 'https://bakery.test' },
        body: JSON.stringify(values),
      }),
    )
    const reply = await response.json()
    expect(reply.error).toBe(Object.keys(expected).length ? 'invalid_fields' : 'spam_check_failed')
    expect(reply.fields ?? {}).toEqual(expected)
    expect(checkFields(values)).toEqual(expected)
  }
})
