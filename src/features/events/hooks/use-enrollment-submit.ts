import { useRef, useState } from 'react'
import { enrollmentError, promotionBlockedMessage, registrationAccessDenied, useEnrollmentWrite } from '../api/registration.api'
import type { Registration } from '../types'
import type { EnrollmentFormMode } from './use-enrollment-form'

type Outcome =
  | { type: 'confirmed' }
  | { type: 'waitlist'; entry: Registration }
  | { type: 'cancelled'; promotionBlocked: boolean }

export function useEnrollmentSubmit(eventId: string, divisionId: string, close: () => void) {
  const writes = useEnrollmentWrite(eventId, divisionId)
  const inFlight = useRef(false)
  const [submitting, setSubmitting] = useState(false)
  const [outcome, setOutcome] = useState<Outcome>()
  const [error, setError] = useState<ReturnType<typeof enrollmentError>>()

  async function submit(mode: EnrollmentFormMode, playerId?: string, partnerId?: string, entryId?: string) {
    if (inFlight.current || (mode !== 'create' && !entryId) || (mode !== 'cancel' && (!playerId || !partnerId))) return
    inFlight.current = true
    setSubmitting(true)
    setError(undefined)
    try {
      if (mode === 'cancel' && entryId) {
        const result = await writes.cancel(entryId)
        setOutcome({ type: 'cancelled', promotionBlocked: result.promotionResult === 'PLAN_ENTRY_LIMIT_EXCEEDED' })
      } else if (playerId && partnerId) {
        const entry = await writes.save(playerId, partnerId, mode === 'edit' ? entryId : undefined)
        if (mode === 'edit') close()
        else setOutcome(entry.status === 'WAITLIST' ? { type: 'waitlist', entry } : { type: 'confirmed' })
      }
    } catch (cause) {
      const failure = enrollmentError(cause, mode)
      setError(failure)
      if (failure.planLimit || !registrationAccessDenied(cause)) void writes.refresh()
    } finally {
      inFlight.current = false
      setSubmitting(false)
    }
  }

  return {
    submit, submitting, outcome, error, setError,
    close: () => { if (!inFlight.current) close() },
    cancellationDetail: outcome?.type === 'cancelled' && outcome.promotionBlocked
      ? promotionBlockedMessage : 'La pareja ya no figura entre las inscripciones activas.',
  }
}
