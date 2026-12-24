import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'

const origin = 'https://example.test'
const env = {
  INQUIRY_ALLOWED_ORIGINS: origin,
  TURNSTILE_SECRET_KEY: 'fake',
  SUPABASE_URL: origin,
  SUPABASE_SECRET_KEYS: '{"default":"fake"}',
}
const valid = { name: ' Sam ', email: 'sam@example.test', message: 'Hi', token: 'test' }
const request = vi.fn()
let handler

beforeAll(async () => {
  vi.stubGlobal('Deno', {
    serve: (callback) => {
      handler = callback
    },
    env: { get: (name) => env[name] },
  })
  vi.stubGlobal('fetch', request)
  await import('../backend/supabase/functions/send-inquiry/index.ts')
})
beforeEach(() => request.mockReset())
afterAll(() => vi.unstubAllGlobals())

function submit(body, site = origin) {
  return handler(
    new Request(origin, {
      method: 'POST',
      headers: { Origin: site },
      body: JSON.stringify(body),
    }),
  )
}

it('allows an SDK POST preflight for allowed origins', async () => {
  const requestedHeaders =
    'authorization, x-client-info, apikey, content-type, x-retry-count, traceparent, tracestate, baggage, x-region'
  const result = await handler(
    new Request(origin, {
      method: 'OPTIONS',
      headers: {
        Origin: origin,
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': requestedHeaders,
      },
    }),
  )

  expect(result.status).toBe(204)
  expect(result.headers.get('Access-Control-Allow-Origin')).toBe(origin)
  expect(result.headers.get('Access-Control-Allow-Methods'))
    .toContain('POST')
  const allowedHeaders = new Set(
    result.headers
      .get('Access-Control-Allow-Headers')
      .split(',')
      .map((header) => header.trim().toLowerCase()),
  )
  for (const header of requestedHeaders.split(',').map((item) => item.trim())) {
    expect(allowedHeaders).toContain(header)
  }
})

it('does not allow OPTIONS preflight for other origins', async () => {
  const result = await handler(
    new Request(origin, {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://other.test',
        'Access-Control-Request-Method': 'POST',
      },
    }),
  )

  expect(result.status).toBe(403)
  expect(result.headers.get('Access-Control-Allow-Origin')).toBeNull()
})

it.each([
  [valid, 'https://other.test', 403],
  [{ ...valid, token: '' }, origin, 403],
  [{ ...valid, message: 'x'.repeat(17000) }, origin, 413],
])(
  'rejects invalid requests before calling external services (case %#)',
  async (body, site, status) => {
    expect((await submit(body, site)).status).toBe(status)
    expect(request).not.toHaveBeenCalled()
  },
)

it('returns field errors without saving', async () => {
  request.mockResolvedValueOnce(Response.json({ success: true }))
  const result = await submit({ ...valid, message: '  ', email: 'invalid' })
  expect(result.status).toBe(422)
  expect((await result.json()).fields).toEqual({ email: 'invalid', message: 'required' })
  expect(request).toHaveBeenCalledTimes(1)
})

it('saves only the trimmed fields after verification', async () => {
  request
    .mockResolvedValueOnce(Response.json({ success: true }))
    .mockResolvedValueOnce(new Response(null, { status: 201 }))
  expect(await (await submit(valid)).json()).toEqual({ ok: true })
  expect(request.mock.calls[1][0]).toBe(origin + '/rest/v1/contact_messages')
  expect(JSON.parse(request.mock.calls[1][1].body)).toEqual({
    name: 'Sam',
    email: valid.email,
    message: 'Hi',
  })
})
