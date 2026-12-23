import { createClient, type SupabaseClient } from '@supabase/supabase-js'

// These come from .env.local (never committed). The publishable key is meant
// for the browser; row-level security decides what it can do.
const url: string | undefined = import.meta.env.VITE_SUPABASE_URL
const key: string | undefined = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

function connect(): SupabaseClient | null {
  if (url && key) {
    try {
      return createClient(url, key)
    } catch {
      // createClient throws when the URL isn't a real URL. Same outcome as missing.
    }
  }
  console.error('Supabase settings are missing or wrong.')
  return null
}

/** null when the settings are missing or wrong. Treat that as "send failed". */
export const supabase = connect()
