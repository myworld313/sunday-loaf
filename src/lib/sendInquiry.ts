import { supabase } from './supabase'

export type Field = 'name' | 'email' | 'message'
export type FieldErrors = Partial<Record<Field, 'required' | 'invalid' | 'too_long'>>

export type SendResult =
  | { status: 'sent' }
  | { status: 'invalid_fields'; fields: FieldErrors }
  | { status: 'spam_check_failed' }
  | { status: 'save_failed' } // the server declined to save
  | { status: 'failed' } // the server said no
  | { status: 'unconfirmed' } // no clear answer, so it may or may not have been saved

// COPY of the field rules in supabase/functions/send-inquiry/index.ts.
// Change both together. tests/sendInquiry.test.js fails if they disagree.
export const LIMITS = { name: 80, email: 254, message: 2000 }
const EMAIL = /^[^@\s.]+(?:\.[^@\s.]+)*@[^@\s.]+(?:\.[^@\s.]+)+$/

/** Checks the form before sending. Returns {} when everything is fine. */
export function checkFields(values: Record<Field, string>): FieldErrors {
  const errors: FieldErrors = {}
  for (const field of ['name', 'email', 'message'] as const) {
    const value = values[field].trim()
    if (value === '') errors[field] = 'required'
    // [...value] counts an emoji as one character. value.length would count two.
    else if ([...value].length > LIMITS[field]) errors[field] = 'too_long'
    else if (field === 'email' && !EMAIL.test(value)) errors[field] = 'invalid'
  }
  return errors
}

// The server can spend 8 seconds on the spam check and 8 more on saving.
const TIME_LIMIT_MS = 25_000

/** Sends the form. Never throws, and never logs what the visitor typed. */
export async function sendInquiry(
  inquiry: Record<Field, string> & { token: string },
): Promise<SendResult> {
  if (!supabase) return { status: 'failed' }

  // Our own timer, because invoke's `timeout` option stops counting before an
  // error reply has been read. This one runs until the finally below.
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIME_LIMIT_MS)
  try {
    const { data, error, response } = await supabase.functions.invoke('send-inquiry', {
      body: inquiry,
      signal: controller.signal,
    })
    // On an error status, supabase-js leaves the reply for us to read.
    // With no reply at all (a network failure), response is undefined.
    return readReply(error ? await response?.json() : data)
  } catch {
    // Reading the reply failed: time ran out, or it wasn't JSON.
    return { status: 'unconfirmed' }
  } finally {
    clearTimeout(timer)
  }
}

type ServerReply = { ok?: boolean; error?: string; fields?: FieldErrors }

/** Turns the server's reply into one result. Anything unfamiliar is unconfirmed. */
function readReply(reply: ServerReply | null | undefined): SendResult {
  if (reply?.ok === true) return { status: 'sent' }
  if (reply?.ok !== false) return { status: 'unconfirmed' }
  if (reply.error === 'invalid_fields' && reply.fields) {
    return { status: 'invalid_fields', fields: reply.fields }
  }
  if (reply.error === 'save_unconfirmed') return { status: 'unconfirmed' }
  if (reply.error === 'save_failed') return { status: 'save_failed' }
  if (reply.error === 'spam_check_failed') return { status: 'spam_check_failed' }
  return { status: 'failed' }
}
