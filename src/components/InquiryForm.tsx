import { Turnstile, type TurnstileInstance } from '@marsidev/react-turnstile'
import { useRef, useState, type FormEvent } from 'react'
import { inquiryAvailable, sendInquiry } from '../lib/sendInquiry'

const inputStyle = 'mt-1 block w-full rounded border border-umber bg-white p-3'
const unavailable = 'The form is unavailable. Please email hello@sundayloaf.com.'
const LIMITS = { name: 80, message: 2000 }
const messages: Record<string, string> = {
  invalid_fields: 'Please check the highlighted fields.',
  spam_check_failed: 'Please complete verification again.',
  spam_check_unavailable: unavailable,
  not_configured: unavailable,
  save_failed: 'We couldn’t save your message. Please try again.',
}

export default function InquiryForm() {
  const widget = useRef<TurnstileInstance>(undefined)
  const [token, setToken] = useState('')
  const [sending, setSending] = useState(false)
  const [status, setStatus] = useState('')
  const [fields, setFields] = useState<Record<string, string>>({})
  const [widgetError, setWidgetError] = useState(false)

  function verificationFailed() {
    setToken('')
    setWidgetError(true)
  }

  function edited(field: 'name' | 'email' | 'message', input: HTMLInputElement | HTMLTextAreaElement) {
    setFields((current) => {
      const next = { ...current }
      delete next[field]
      return next
    })
    setStatus('')

    if (field === 'name' || field === 'message') {
      const max = LIMITS[field]
      input.setCustomValidity([...input.value].length > max ? `Enter no more than ${max} characters.` : '')
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!token || sending) return
    const form = event.currentTarget
    const data = new FormData(form)
    const name = String(data.get('name')).trim()
    const message = String(data.get('message')).trim()
    const tooLong = {
      ...( [...name].length > LIMITS.name ? { name: 'too_long' } : {}),
      ...( [...message].length > LIMITS.message ? { message: 'too_long' } : {}),
    }
    if (Object.keys(tooLong).length) {
      setFields(tooLong)
      setStatus(messages.invalid_fields)
      return
    }
    setSending(true)
    setStatus('')
    setFields({})
    const result = await sendInquiry({
      name,
      email: String(data.get('email')).trim(),
      message,
      token,
    })
    if (result.ok) {
      form.reset()
      setStatus('Thanks! We received your message.')
    } else {
      setFields(result.fields ?? {})
      setStatus(
        messages[result.error] ??
          'We couldn’t confirm delivery. Please email hello@sundayloaf.com.',
      )
    }
    setSending(false)
    setToken('')
    widget.current?.reset()
  }

  if (!inquiryAvailable) return <p>{unavailable}</p>

  return (
    <form onSubmit={submit} className="space-y-5">
      <fieldset disabled={sending} className="space-y-4">
        <label className="block">
          Name
          <input
            name="name"
            aria-label="Name"
            autoComplete="name"
            required
            aria-invalid={!!fields.name}
            onChange={(event) => edited('name', event.currentTarget)}
            className={inputStyle}
          />
          {fields.name && <span className="text-red">Enter a name up to 80 characters.</span>}
        </label>
        <label className="block">
          Email
          <input
            name="email"
            aria-label="Email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            aria-invalid={!!fields.email}
            onChange={(event) => edited('email', event.currentTarget)}
            className={inputStyle}
          />
          {fields.email && <span className="text-red">Enter a valid email address.</span>}
        </label>
        <label className="block">
          Message
          <textarea
            name="message"
            aria-label="Message"
            rows={6}
            required
            aria-invalid={!!fields.message}
            onChange={(event) => edited('message', event.currentTarget)}
            className={inputStyle}
          />
          {fields.message && (
            <span className="text-red">Enter a message up to 2,000 characters.</span>
          )}
        </label>
      </fieldset>
      <Turnstile
        ref={widget}
        siteKey={import.meta.env.VITE_TURNSTILE_SITE_KEY}
        options={{ size: 'flexible' }}
        onSuccess={(value) => {
          setToken(value)
          setWidgetError(false)
        }}
        onExpire={() => setToken('')}
        onError={verificationFailed}
        onUnsupported={verificationFailed}
        scriptOptions={{ onError: verificationFailed }}
      />
      {widgetError && (
        <p role="alert">Verification failed. Refresh the page or email hello@sundayloaf.com.</p>
      )}
      <button
        type="submit"
        disabled={!token || sending}
        className="rounded bg-red px-5 py-3 text-white disabled:opacity-60"
      >
        {sending ? 'Sending…' : 'Send message'}
      </button>
      <p role="status">{status}</p>
    </form>
  )
}
