import * as SecureStore from 'expo-secure-store'
import { safeInternalPath } from './access-destination'
import type { AccessActivity } from './api/google'
const key = 'google-restart-context'
type Restart = { intent?: AccessActivity; returnPath: string | null; expires: number }
export async function rememberGoogleRestart(intent?: AccessActivity, returnPath?: string | null) {
  try { await SecureStore.setItemAsync(key, JSON.stringify({ intent, returnPath: safeInternalPath(returnPath), expires: Date.now() + 30 * 60_000 })) } catch { /* Storage is optional. */ }
}
export async function googleRestartPath(): Promise<{ pathname: '/login' | '/register/player' | '/register/club'; params: { returnUrl?: string } }> {
  try {
    const raw = await SecureStore.getItemAsync(key)
    await SecureStore.deleteItemAsync(key)
    const value = raw ? JSON.parse(raw) as Restart : undefined
    if (!value || value.expires < Date.now()) return { pathname: '/login', params: {} }
    const pathname = value.intent === 'PLAYER' ? '/register/player' : value.intent === 'CLUB' ? '/register/club' : '/login'
    const destination = safeInternalPath(value.returnPath)
    return { pathname, params: destination ? { returnUrl: destination } : {} }
  } catch { return { pathname: '/login', params: {} } }
}
