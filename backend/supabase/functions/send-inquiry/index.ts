// send-inquiry: the only way a contact message gets saved.
// Order: allowed site -> settings -> size -> Cloudflare spam check -> fields -> save.
//
// Every reply is JSON: { ok: true } or { ok: false, error: <code>, fields?: {...} }.
// src/lib/sendInquiry.ts depends on these codes, so don't rename them.
// Logs hold a code and a status only, never what the visitor typed.

type ErrorCode =
  | 'method_not_allowed'
  | 'origin_not_allowed'
  | 'not_configured'
  | 'payload_too_large'
  | 'invalid_request'
  | 'spam_check_failed'
  | 'spam_check_unavailable'
  | 'invalid_fields'
  | 'save_failed'

type FieldError = 'required' | 'invalid' | 'too_long'
type FieldErrors = { name?: FieldError; email?: FieldError; message?: FieldError }

const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'
const MAX_BODY_BYTES = 16 * 1024
const MAX_TOKEN_LENGTH = 2048 // Cloudflare's documented maximum
const TIMEOUT_MS = 8000

// Same limits as the checks on public.contact_messages.
const LIMITS = { name: 80, email: 254, message: 2000 }
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

// Cloudflare codes that mean "this token is no good". Anything else is our
// problem or theirs, not the visitor's.
const BAD_TOKEN_CODES = ['missing-input-response', 'invalid-input-response', 'timeout-or-duplicate']

Deno.serve(async (req: Request): Promise<Response> => {
  const allowedOrigins = (Deno.env.get('INQUIRY_ALLOWED_ORIGINS') ?? '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/$/, ''))
    .filter(Boolean)
  const origin = req.headers.get('Origin')
  const originAllowed = origin !== null && allowedOrigins.includes(origin)

  const headers: Record<string, string> = { Vary: 'Origin', 'Cache-Control': 'no-store' }
  if (originAllowed) {
    headers['Access-Control-Allow-Origin'] = origin
    headers['Access-Control-Allow-Methods'] = 'POST, OPTIONS'
    // The standard headers supabase-js can send (see @supabase/supabase-js/cors),
    // plus the function-region header used by configured regional invocations.
    headers['Access-Control-Allow-Headers'] =
      'authorization, x-client-info, apikey, content-type, x-retry-count, traceparent, tracestate, baggage, x-region'
  }

  const fail = (status: number, error: ErrorCode, fields?: FieldErrors) =>
    Response.json({ ok: false, error, fields }, { status, headers })

  if (req.method !== 'POST' && req.method !== 'OPTIONS') {
    return fail(405, 'method_not_allowed')
  }
  if (allowedOrigins.length === 0) {
    console.error('send-inquiry: INQUIRY_ALLOWED_ORIGINS is not set')
    return fail(500, 'not_configured')
  }
  if (!originAllowed) return fail(403, 'origin_not_allowed')
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers })

  const turnstileSecret = Deno.env.get('TURNSTILE_SECRET_KEY')
  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const supabaseKey = readSecretKey()
  if (!turnstileSecret || !supabaseUrl || !supabaseKey) {
    console.error('send-inquiry: a server secret is not set')
    return fail(500, 'not_configured')
  }

  const text = await readLimited(req)
  if (text === null) return fail(413, 'payload_too_large')
  const body = parseObject(text)
  if (!body) return fail(400, 'invalid_request')

  const spamCheck = await checkToken(body.token, turnstileSecret)
  if (spamCheck === 'failed') return fail(403, 'spam_check_failed')
  if (spamCheck === 'unavailable') return fail(503, 'spam_check_unavailable')

  const name = clean(body.name)
  const email = clean(body.email)
  const message = clean(body.message)
  const fields: FieldErrors = {
    name: checkText(name, LIMITS.name),
    email: checkText(email, LIMITS.email) ?? (EMAIL.test(email) ? undefined : 'invalid'),
    message: checkText(message, LIMITS.message),
  }
  if (fields.name || fields.email || fields.message) return fail(422, 'invalid_fields', fields)

  const saved = await save({ name, email, message }, supabaseUrl, supabaseKey)
  return saved ? Response.json({ ok: true }, { headers }) : fail(500, 'save_failed')
})

/** Supabase supplies this as a JSON object of named keys. */
function readSecretKey(): string | null {
  const key = parseObject(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '')?.default
  return typeof key === 'string' && key !== '' ? key : null
}

/** Reads the body, or returns null as soon as it passes the size limit. */
async function readLimited(req: Request): Promise<string | null> {
  if (!req.body) return ''
  const decoder = new TextDecoder()
  let bytes = 0
  let text = ''
  for await (const chunk of req.body) {
    bytes += chunk.byteLength
    if (bytes > MAX_BODY_BYTES) return null
    text += decoder.decode(chunk, { stream: true })
  }
  return text + decoder.decode()
}

function parseObject(text: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(text)
    return typeof value === 'object' && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null
  } catch {
    return null
  }
}

function clean(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function checkText(value: string, max: number): FieldError | undefined {
  if (value === '') return 'required'
  // Count characters the way Postgres char_length does, so an emoji is one.
  if ([...value].length > max) return 'too_long'
  // Postgres text can't hold a null character.
  if (value.includes('\0')) return 'invalid'
  return undefined
}

async function checkToken(
  token: unknown,
  secret: string,
): Promise<'passed' | 'failed' | 'unavailable'> {
  if (typeof token !== 'string' || token === '' || token.length > MAX_TOKEN_LENGTH) return 'failed'
  try {
    const response = await fetch(SITEVERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret, response: token }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    const result = parseObject(await response.text())
    if (response.ok && result?.success === true) return 'passed'

    const codes = Array.isArray(result?.['error-codes']) ? result['error-codes'] : []
    if (codes.some((code) => BAD_TOKEN_CODES.includes(code))) return 'failed'
    console.error('send-inquiry: spam check unavailable', response.status, codes.join(','))
  } catch (error) {
    console.error('send-inquiry: spam check unavailable', errorName(error))
  }
  return 'unavailable'
}

async function save(
  row: { name: string; email: string; message: string },
  url: string,
  key: string,
): Promise<boolean> {
  try {
    const response = await fetch(`${url}/rest/v1/contact_messages`, {
      method: 'POST',
      // New secret keys go in apikey only. They are not JWTs, so no Authorization header.
      headers: { apikey: key, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify(row),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    // The error body can quote the row, so log the status and drop the rest.
    if (!response.ok) console.error('send-inquiry: save failed', response.status)
    await response.body?.cancel()
    return response.ok
  } catch (error) {
    console.error('send-inquiry: save failed', errorName(error))
    return false
  }
}

function errorName(error: unknown): string {
  return error instanceof Error ? error.name : 'unknown'
}
