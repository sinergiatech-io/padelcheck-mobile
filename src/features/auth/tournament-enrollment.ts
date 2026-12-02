import { deleteItemAsync, getItemAsync, setItemAsync } from 'expo-secure-store'
import { withStorageDeadline } from '@/lib/storage-deadline'

const uuid = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}'
export const isTournamentEnrollment = (value: string | null | undefined): value is string =>
  typeof value === 'string' && new RegExp('^/events/' + uuid + '/categories/' + uuid + '/enroll$', 'i').test(value)

type Journey = 'signup' | 'recovery'
const key = (journey: Journey) => 'padelcheck.enrollment.' + journey
const lifetime = 24 * 60 * 60 * 1000

function validReturn(value: string | null) {
  if (!value) return null
  const [saved, path] = value.split('|')
  const age = Date.now() - Number(saved)
  return isTournamentEnrollment(path) && age >= 0 && age < lifetime ? path : null
}

export async function rememberEnrollment(journey: Journey, path: string | null) {
  try {
    if (isTournamentEnrollment(path)) await withStorageDeadline(() => setItemAsync(key(journey), Date.now() + '|' + path))
    else await withStorageDeadline(() => deleteItemAsync(key(journey)))
  } catch {
    // The explicit return parameter still works without device storage.
  }
}

export async function restoredEnrollment(journey: Journey) {
  try { return validReturn(await withStorageDeadline(() => getItemAsync(key(journey)))) }
  catch { return null }
}
