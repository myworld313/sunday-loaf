import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'

// Nothing here is real: fetch is a stand-in, so no test reaches the internet.
const site = 'https://bakery.test'
const settings = {
  INQUIRY_ALLOWED_ORIGINS: `http://localhost:5173, ${site}`,
  TURNSTILE_SECRET_KEY: 'fake-turnstile',
  SUPABASE_URL: 'https://database.test',
  SUPABASE_SECRET_KEYS: '{"default":"fake-key"}',
}
const valid = { name: ' Sam ', email: 'sam@example.test', message: 'Rye please', token: 'token' }
const fetchMock = vi.fn()
let env
let handler
let logs

beforeAll(async () => {
  vi.stubGlobal('Deno', {
    serve: (callback) => {
      handler = callback
    },
    env: { get: (name) => env[name] },
  })
  vi.stubGlobal('fetch', fetchMock)
  await import('../supabase/functions/send-inquiry/index.ts')
})
beforeEach(() => {
  env = { ...settings }
  fetchMock.mockReset()
  logs = vi.spyOn(console, 'error').mockReset().mockImplementation(() => {})
})
afterAll(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

async function send(body, { origin = site, method = 'POST' } = {}) {
  const hasBody = method === 'POST'
  const response = await handler(
    new Request('https://function.test', {
      method,
      headers: { Origin: origin },
      body: hasBody ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
    }),
  )
  const text = await response.text()
  return { status: response.status, headers: response.headers, reply: text && JSON.parse(text) }
}

const spamCheckSays = (result) => fetchMock.mockResolvedValueOnce(Response.json(result))

it('saves the trimmed fields after the spam check passes', async () => {
  spamCheckSays({ success: true })
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 201 }))

  const { status, headers, reply } = await send(valid)
  expect(status).toBe(200)
  expect(reply).toEqual({ ok: true })
  expect(headers.get('Access-Control-Allow-Origin')).toBe(site)

  const [spamCheck, save] = fetchMock.mock.calls
  expect(spamCheck[0]).toBe('https://challenges.cloudflare.com/turnstile/v0/siteverify')
  expect(JSON.parse(spamCheck[1].body)).toEqual({ secret: 'fake-turnstile', response: 'token' })
  expect(save[0]).toBe('https://database.test/rest/v1/contact_messages')
  expect(save[1].headers.apikey).toBe('fake-key')
  expect(save[1].headers).not.toHaveProperty('Authorization')
  expect(JSON.parse(save[1].body)).toEqual({
    name: 'Sam',
    email: 'sam@example.test',
    message: 'Rye please',
  })
})

it.each([
  [{}, { name: 'required', email: 'required', message: 'required' }],
  [{ ...valid, message: '   ' }, { message: 'required' }],
  [{ ...valid, name: 42 }, { name: 'required' }],
  [{ ...valid, email: 'sam@bakery' }, { email: 'invalid' }],
  [
    { ...valid, name: 'x'.repeat(81), email: `${'x'.repeat(250)}@a.co`, message: 'x'.repeat(2001) },
    { name: 'too_long', email: 'too_long', message: 'too_long' },
  ],
])('returns field errors without using up the token (case %#)', async (body, fields) => {
  const { status, reply } = await send(body)
  expect(status).toBe(422)
  expect(reply).toEqual({ ok: false, error: 'invalid_fields', fields })
  expect(fetchMock).not.toHaveBeenCalled()
})

it('accepts fields exactly at the limits, counting an emoji as one character', async () => {
  spamCheckSays({ success: true })
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 201 }))
  const { status } = await send({ ...valid, name: '🍞'.repeat(80), message: 'x'.repeat(2000) })
  expect(status).toBe(200)
})

it.each([
  ['{not json', 400, 'invalid_request'],
  ['null', 400, 'invalid_request'],
  ['[]', 400, 'invalid_request'],
  [{ ...valid, message: 'x'.repeat(17000) }, 413, 'payload_too_large'],
])('rejects a body that is broken or too big (case %#)', async (body, status, error) => {
  expect(await send(body)).toMatchObject({ status, reply: { ok: false, error } })
  expect(fetchMock).not.toHaveBeenCalled()
})

it.each([undefined, '', 'x'.repeat(2049)])(
  'rejects a missing or oversized token without asking Cloudflare (case %#)',
  async (token) => {
    const { status, reply } = await send({ ...valid, token })
    expect(status).toBe(403)
    expect(reply.error).toBe('spam_check_failed')
    expect(fetchMock).not.toHaveBeenCalled()
  },
)

it.each(['invalid-input-response', 'timeout-or-duplicate'])(
  'does not save when Cloudflare rejects the token (%s)',
  async (code) => {
    spamCheckSays({ success: false, 'error-codes': [code] })
    const { status, reply } = await send(valid)
    expect(status).toBe(403)
    expect(reply.error).toBe('spam_check_failed')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  },
)

it.each([
  ['Cloudflare cannot be reached', () => fetchMock.mockRejectedValueOnce(new Error('offline'))],
  ['Cloudflare sends a web page', () => fetchMock.mockResolvedValueOnce(new Response('<html>'))],
  [
    'our secret is wrong',
    () => spamCheckSays({ success: false, 'error-codes': ['invalid-input-secret'] }),
  ],
])('does not save when %s', async (_reason, arrange) => {
  arrange()
  const { status, reply } = await send(valid)
  expect(status).toBe(503)
  expect(reply.error).toBe('spam_check_unavailable')
  expect(fetchMock).toHaveBeenCalledTimes(1)
})

it.each(['POST', 'OPTIONS'])('blocks %s from another site', async (method) => {
  const { status, headers, reply } = await send(valid, { origin: 'https://other.test', method })
  expect(status).toBe(403)
  expect(reply.error).toBe('origin_not_allowed')
  expect(headers.get('Access-Control-Allow-Origin')).toBeNull()
  expect(fetchMock).not.toHaveBeenCalled()
})

it('answers the browser check that comes before the real request', async () => {
  const { status, headers } = await send(undefined, { method: 'OPTIONS' })
  expect(status).toBe(204)
  expect(headers.get('Access-Control-Allow-Origin')).toBe(site)
  // The headers supabase-js sends with functions.invoke().
  for (const name of ['authorization', 'x-client-info', 'apikey', 'content-type']) {
    expect(headers.get('Access-Control-Allow-Headers')).toContain(name)
  }
})

it('accepts POST only', async () => {
  const { status, reply } = await send(undefined, { method: 'GET' })
  expect(status).toBe(405)
  expect(reply.error).toBe('method_not_allowed')
})

it.each([
  ['INQUIRY_ALLOWED_ORIGINS', undefined],
  ['TURNSTILE_SECRET_KEY', undefined],
  ['SUPABASE_URL', undefined],
  ['SUPABASE_SECRET_KEYS', undefined],
  ['SUPABASE_SECRET_KEYS', '{"other":"fake-key"}'],
])('stops when a setting is missing (%s = %s)', async (name, value) => {
  env[name] = value
  const { status, reply } = await send(valid)
  expect(status).toBe(500)
  expect(reply.error).toBe('not_configured')
  expect(fetchMock).not.toHaveBeenCalled()
})

it.each([
  [
    'the database refuses the row',
    500, 'save_failed',
    () => fetchMock.mockResolvedValueOnce(Response.json({ details: valid }, { status: 400 })),
  ],
  [
    'the database times out',
    504, 'save_unconfirmed',
    () => fetchMock.mockRejectedValueOnce(new DOMException('Timed out', 'TimeoutError')),
  ],
  [
    'the database cannot be reached',
    504, 'save_unconfirmed',
    () => fetchMock.mockRejectedValueOnce(new Error(`failed: ${JSON.stringify(valid)}`)),
  ],
])('reports the save outcome without repeating the message when %s', async (_reason, expectedStatus, error, arrange) => {
  spamCheckSays({ success: true })
  arrange()
  const { status, reply } = await send(valid)
  expect(status).toBe(expectedStatus)
  expect(reply).toEqual({ ok: false, error })
  expect(fetchMock).toHaveBeenCalledTimes(2)
  expect(logs).toHaveBeenCalledTimes(1)
  expect(JSON.stringify(logs.mock.calls)).not.toMatch(/Sam|sam@example|Rye|fake-key/)
})
