// Cloudflare Turnstile: the spam check on the contact form.
// Cloudflare says not to copy or proxy this script, so it loads from their address.
const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
const LOAD_LIMIT_MS = 10_000

export type SpamCheck =
  | { status: 'waiting' }
  | { status: 'ready'; token: string }
  | { status: 'failed' }

// The parts of Cloudflare's script that we use.
declare global {
  interface Window {
    turnstile?: {
      render(box: HTMLElement, options: Record<string, unknown>): string | undefined
      reset(id: string): void
      remove(id: string): void
    }
  }
}

// Kept outside the function so the script is added once, however often the form mounts.
let loading: Promise<void> | undefined

function loadScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve()
  if (loading) return loading

  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = SCRIPT_URL
    script.onload = () => {
      loading = undefined
      resolve()
    }
    script.onerror = () => {
      // Forget this try, so the next visit to the page can try again.
      script.remove()
      loading = undefined
      reject(new Error('Turnstile did not load'))
    }
    document.head.append(script)
  })
  return loading
}

/**
 * Puts the spam check inside `box` and reports every change to `onChange`.
 * Call `reset` to get a new token, and `remove` when the form goes away.
 */
export function showSpamCheck(box: HTMLElement, onChange: (check: SpamCheck) => void) {
  let id: string | undefined
  let removed = false

  const wait = () => onChange({ status: 'waiting' })
  const fail = () => onChange({ status: 'failed' })

  // Too slow counts as failed, but if the script still arrives the check goes ahead.
  const timer = setTimeout(() => {
    loading = undefined
    fail()
  }, LOAD_LIMIT_MS)

  async function start() {
    try {
      const sitekey: string | undefined = import.meta.env.VITE_TURNSTILE_SITE_KEY
      if (!sitekey) throw new Error('VITE_TURNSTILE_SITE_KEY is missing')
      await loadScript()
      // React StrictMode mounts, removes and mounts again. Skip the removed one.
      if (removed) return
      if (!window.turnstile) throw new Error('Turnstile did not start')

      id = window.turnstile.render(box, {
        sitekey,
        theme: 'light',
        // The flexible size needs 300px. The form is 272px wide on a small phone.
        size: box.clientWidth < 300 ? 'compact' : 'flexible',
        // Hidden unless Cloudflare needs the visitor to do something.
        appearance: 'interaction-only',
        // No hidden form input: the token goes to onChange instead.
        'response-field': false,
        callback: (token: string) => onChange({ status: 'ready', token }),
        // Cloudflare starts again by itself after these two.
        'expired-callback': wait,
        'timeout-callback': wait,
        'error-callback': fail,
        'unsupported-callback': fail,
      })
      if (!id) throw new Error('Turnstile did not start')
    } catch {
      if (!removed) fail()
    } finally {
      clearTimeout(timer)
    }
  }
  void start()

  return {
    reset() {
      if (!id) return
      wait()
      window.turnstile?.reset(id)
    },
    remove() {
      removed = true
      clearTimeout(timer)
      if (id) window.turnstile?.remove(id)
      id = undefined
    },
  }
}
