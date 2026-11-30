import { useState } from 'react'
import type { EnrollablePlayer, Registration } from '../types'

export type EnrollmentFormMode = 'create' | 'edit' | 'cancel'

export function useEnrollmentForm(currentPlayer: EnrollablePlayer | undefined, registration?: Registration) {
  const registeredPartner = registration?.players.find(player => player.id && player.id !== currentPlayer?.id)
  const [selection, setPartner] = useState<EnrollablePlayer | null>()
  const original = registeredPartner?.id ? { ...registeredPartner, id: registeredPartner.id } : null
  const partner = selection === undefined ? original : selection
  const canConfirm = Boolean(currentPlayer && partner && currentPlayer.id !== partner.id
    && (!registration || registration.isOwn && partner.id !== original?.id))

  return { partner, setPartner, canConfirm }
}
