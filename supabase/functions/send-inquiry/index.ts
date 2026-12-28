// send-inquiry: the only way a contact message gets saved.
// Order: allowed site -> settings -> size -> fields -> spam check -> save.
//
// Every reply is JSON: { ok: true } or { ok: false, error: <code>, fields?: {...} }.
// Logs hold a code or a status only, never what the visitor typed.

type FieldError = 'required' | 'invalid' | 'too_long'

const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'
const MAX_BODY_BYTES = 16 * 1024
const MAX_TOKEN_LENGTH = 2048 // Cloudflare's documented maximum
const TIMEOUT_MS = 8000
const EMAIL = /^[^@\s.]+(?:\.[^@\s.]+)*@[^@\s.]+(?:\.[^@\s.]+)+$/

// Cloudflare codes that mean "this token is no good". Any other code is a
// problem with our settings or with Cloudflare, not with the visitor.
const BAD_TOKEN_CODES = ['missing-input-response', 'invalid-input-response', 'timeout-or-duplicate']

Deno.serve(async (req: Request): Promise<Response> => {
  // 1. Allowed site. The setting is a comma-separated list, with no slash at the end.
  const allowedOrigins = (Deno.env.get('INQUIRY_ALLOWED_ORIGINS') ?? '')
    .split(',')
    .map((site) => site.trim())
    .filter(Boolean)
  const origin = req.headers.get('Origin') ?? ''
  const headers: Record<string, string> = { Vary: 'Origin' }

  const fail = (status: number, error: string, fields?: Record<string, FieldError>) =>
    Response.json({ ok: false, error, fields }, { status, headers })

  if (allowedOrigins.length === 0) {
    console.error('send-inquiry: INQUIRY_ALLOWED_ORIGINS is not set')
    return fail(500, 'not_configured')
  }
  if (!allowedOrigins.includes(origin)) return fail(403, 'origin_not_allowed')

  headers['Access-Control-Allow-Origin'] = origin
  headers['Access-Control-Allow-Headers'] = 'authorization, x-client-info, apikey, content-type'

  // Before the real request, the browser sends OPTIONS to ask if it may.
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers })
  if (req.method !== 'POST') return fail(405, 'method_not_allowed')

  // 2. Settings. Supabase supplies its secret keys as JSON: { "default": "..." }.
  const turnstileSecret = Deno.env.get('TURNSTILE_SECRET_KEY')
  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const supabaseKey = parseObject(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '')?.default
  if (!turnstileSecret || !supabaseUrl || typeof supabaseKey !== 'string' || !supabaseKey) {
    console.error('send-inquiry: a server setting is missing')
    return fail(500, 'not_configured')
  }

  // 3. Size.
  const text = await readLimited(req)
  if (text === null) return fail(413, 'payload_too_large')
  const body = parseObject(text)
  if (!body) return fail(400, 'invalid_request')

  // 4. Fields. Same limits as the checks on public.contact_messages.
  const row = { name: clean(body.name), email: clean(body.email), message: clean(body.message) }
  const fields: Record<string, FieldError> = {}
  checkLength(fields, 'name', row.name, 80)
  checkLength(fields, 'email', row.email, 254)
  checkLength(fields, 'message', row.message, 2000)
  if (!fields.email && !EMAIL.test(row.email)) fields.email = 'invalid'
  if (Object.keys(fields).length > 0) return fail(422, 'invalid_fields', fields)

  // 5. Spam check. After the fields, because each token works only once.
  const spamCheck = await checkToken(body.token, turnstileSecret)
  if (spamCheck === 'failed') return fail(403, 'spam_check_failed')
  if (spamCheck === 'unavailable') return fail(503, 'spam_check_unavailable')

  // 6. Save.
  const saved = await save(row, supabaseUrl, supabaseKey)
  if (saved === 'unconfirmed') return fail(504, 'save_unconfirmed')
  return saved ? Response.json({ ok: true }, { headers }) : fail(500, 'save_failed')
})

/** Reads the body, or returns null as soon as it passes the size limit. */
async function readLimited(req: Request): Promise<string | null> {
  const decoder = new TextDecoder()
  let bytes = 0
  let text = ''
  for await (const chunk of req.body ?? []) {
    bytes += chunk.byteLength
    if (bytes > MAX_BODY_BYTES) return null
    text += decoder.decode(chunk, { stream: true })
  }
  return text + decoder.decode()
}

/** Turns JSON text into an object, or null when it isn't one. */
function parseObject(text: string): Record<string, unknown> | null {
  try {
    const value = JSON.parse(text)
    return typeof value === 'object' && !Array.isArray(value) ? value : null
  } catch {
    return null
  }
}

function clean(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function checkLength(
  fields: Record<string, FieldError>,
  field: string,
  value: string,
  max: number,
) {
  if (value === '') fields[field] = 'required'
  // [...value] counts an emoji as one character, the way Postgres does.
  else if ([...value].length > max) fields[field] = 'too_long'
}

/** Asks Cloudflare whether the visitor's Turnstile token is real. */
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
    const result = await response.json()
    if (result.success === true) return 'passed'

    const codes: string[] = result['error-codes'] ?? []
    if (codes.some((code) => BAD_TOKEN_CODES.includes(code))) return 'failed'
    console.error('send-inquiry: spam check unavailable', response.status, codes.join(','))
  } catch (error) {
    console.error('send-inquiry: spam check unavailable', errorName(error))
  }
  return 'unavailable'
}

/** Adds one row with the secret key, which only the server has. */
async function save(
  row: { name: string; email: string; message: string },
  url: string,
  key: string,
): Promise<boolean | 'unconfirmed'> {
  try {
    const response = await fetch(`${url}/rest/v1/contact_messages`, {
      method: 'POST',
      // The secret key goes in apikey only. It isn't a JWT, so no Authorization header.
      headers: { apikey: key, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify(row),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    // The error reply can quote the row, so log the status and nothing else.
    if (!response.ok) console.error('send-inquiry: save failed', response.status)
    return response.ok
  } catch (error) {
    console.error('send-inquiry: save failed', errorName(error))
    // The database may have committed the row before the connection dropped.
    return 'unconfirmed'
  }
}

/** The kind of error only. Its message could repeat what the visitor typed. */
function errorName(error: unknown): string {
  return error instanceof Error ? error.name : 'unknown'
}
