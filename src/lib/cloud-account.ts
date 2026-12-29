import { useCallback, useEffect, useState } from 'react'

type SupabaseSession = {
  access_token: string
  refresh_token: string
  expires_at?: number
  expires_in?: number
  token_type?: string
  user: { id: string; email?: string }
}
export type CloudUser = { id: string; email: string }

const STORAGE_KEY = 'gma:supabase-session'
const url = import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, '')
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY
export const cloudAccountConfigured = Boolean(url && anonKey)

function headers(token?: string): Record<string, string> {
  return {
    apikey: anonKey ?? '',
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

function saveSession(session: SupabaseSession | null) {
  if (typeof window === 'undefined') return
  if (session) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session))
  else window.localStorage.removeItem(STORAGE_KEY)
}

function readSession(): SupabaseSession | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) as SupabaseSession : null
  } catch {
    return null
  }
}

async function authRequest(path: string, body?: unknown, token?: string) {
  if (!url || !anonKey) throw new Error('Cloud accounts are not configured yet.')
  const response = await fetch(`${url}/auth/v1/${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: headers(token),
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.msg || data.message || data.error_description || data.error || 'Authentication failed.')
  return data
}

async function currentUser(session: SupabaseSession): Promise<CloudUser> {
  const user = await authRequest('user', undefined, session.access_token)
  return { id: user.id, email: user.email ?? '' }
}

async function refreshSession(session: SupabaseSession): Promise<SupabaseSession> {
  const data = await authRequest('token?grant_type=refresh_token', { refresh_token: session.refresh_token })
  const next = { ...data, expires_at: Math.floor(Date.now() / 1000) + (data.expires_in ?? 3600) } as SupabaseSession
  saveSession(next)
  return next
}

export function useCloudAccount() {
  const [session, setSession] = useState<SupabaseSession | null>(null)
  const [user, setUser] = useState<CloudUser | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let active = true
    const restore = async () => {
      let stored = readSession()
      if (!stored) { if (active) setReady(true); return }
      try {
        if (stored.expires_at && stored.expires_at < Math.floor(Date.now() / 1000) + 60) {
          stored = await refreshSession(stored)
        }
        const current = await currentUser(stored)
        if (active) { setSession(stored); setUser(current) }
      } catch {
        saveSession(null)
      } finally {
        if (active) setReady(true)
      }
    }
    void restore()
    return () => { active = false }
  }, [])

  const acceptSession = useCallback(async (next: SupabaseSession) => {
    const normalized = {
      ...next,
      expires_at: next.expires_at ?? Math.floor(Date.now() / 1000) + (next.expires_in ?? 3600),
    }
    saveSession(normalized)
    setSession(normalized)
    setUser(await currentUser(normalized))
  }, [])

  const signUp = useCallback(async (email: string, password: string) => {
    const data = await authRequest('signup', { email, password })
    if (data.access_token) await acceptSession(data as SupabaseSession)
    return !data.access_token
  }, [acceptSession])

  const signIn = useCallback(async (email: string, password: string) => {
    const data = await authRequest('token?grant_type=password', { email, password })
    await acceptSession(data as SupabaseSession)
  }, [acceptSession])

  const signOut = useCallback(async () => {
    if (session) await authRequest('logout', {}, session.access_token).catch(() => undefined)
    saveSession(null)
    setSession(null)
    setUser(null)
  }, [session])

  return { user, ready, configured: cloudAccountConfigured, accessToken: session?.access_token ?? null, signUp, signIn, signOut }
}

export type CloudProfileSnapshot = {
  profile: object
  achievements: object
}

export async function readCloudProfile(userId: string, token: string): Promise<CloudProfileSnapshot | null> {
  if (!url || !anonKey) return null
  const query = new URLSearchParams({ select: 'profile,achievements', user_id: `eq.${userId}`, limit: '1' })
  const response = await fetch(`${url}/rest/v1/player_profiles?${query}`, { headers: headers(token) })
  if (!response.ok) throw new Error('Could not load your cloud profile.')
  const rows = await response.json() as CloudProfileSnapshot[]
  return rows[0] ?? null
}

export async function writeCloudProfile(
  userId: string,
  token: string,
  nickname: string,
  snapshot: CloudProfileSnapshot,
): Promise<void> {
  if (!url || !anonKey) return
  const response = await fetch(`${url}/rest/v1/player_profiles?on_conflict=user_id`, {
    method: 'POST',
    headers: { ...headers(token), Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({
      user_id: userId,
      nickname: nickname.slice(0, 20),
      profile: snapshot.profile,
      achievements: snapshot.achievements,
      updated_at: new Date().toISOString(),
    }),
  })
  if (!response.ok) throw new Error('Could not save your cloud profile.')
}

export type CloudAccountController = ReturnType<typeof useCloudAccount>
