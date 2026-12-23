import { supabase } from '../../backend/supabase'

type Inquiry = { name: string; email: string; message: string; token: string }
type Reply = { ok: true } | { ok: false; error: string; fields?: Record<string, string> }

export const inquiryAvailable = Boolean(supabase && import.meta.env.VITE_TURNSTILE_SITE_KEY)

export async function sendInquiry(body: Inquiry): Promise<Reply> {
  if (!supabase) return { ok: false, error: 'not_configured' }
  try {
    const { data, error, response } = await supabase.functions.invoke<Reply>('send-inquiry', {
      body,
      timeout: 25000,
    })
    if (!error && data?.ok === true) return data
    const failure = error ? await response?.json() : data
    if (failure?.ok === false && typeof failure.error === 'string') return failure
  } catch {
    // Network failures and non-JSON gateway responses have no field details.
  }
  return { ok: false, error: 'unconfirmed' }
}
