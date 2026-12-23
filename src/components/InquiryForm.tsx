import { Turnstile, type TurnstileInstance } from '@marsidev/react-turnstile'
import { useRef, useState, type FormEvent } from 'react'
import { inquiryAvailable, sendInquiry } from '../lib/sendInquiry'

const inputStyle = 'mt-1 block w-full rounded border border-umber bg-white p-3'
const unavailable = 'The form is unavailable. Please email hello@sundayloaf.com.'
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

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!token || sending) return
    const form = event.currentTarget
    const data = new FormData(form)
    setSending(true)
    setStatus('')
    setFields({})
    const result = await sendInquiry({
      name: String(data.get('name')).trim(),
      email: String(data.get('email')).trim(),
      message: String(data.get('message')).trim(),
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
            autoComplete="name"
            required
            maxLength={80}
            aria-invalid={!!fields.name}
            className={inputStyle}
          />
          {fields.name && <span className="text-red">Enter a name up to 80 characters.</span>}
        </label>
        <label className="block">
          Email
          <input
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            aria-invalid={!!fields.email}
            className={inputStyle}
          />
          {fields.email && <span className="text-red">Enter a valid email address.</span>}
        </label>
        <label className="block">
          Message
          <textarea
            name="message"
            rows={6}
            required
            maxLength={2000}
            aria-invalid={!!fields.message}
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
