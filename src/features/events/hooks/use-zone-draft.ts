import { useEffect, useState } from 'react'
import type { ResolvedLocation } from '@/features/auth/registration-location'
import { nativePosition } from '@/features/auth/native-location'
import { useRegistrationLocation } from '@/features/auth/use-registration-location'

export function useZoneDraft(zone?: ResolvedLocation | null) {
  const [initialZone] = useState(zone)
  const { model, state } = useRegistrationLocation(nativePosition, false)

  useEffect(() => {
    if (initialZone) {
      const { latitude, longitude } = initialZone
      const point = latitude != null && longitude != null ? { latitude, longitude } : undefined
      void model.preset(initialZone, point)
    }
    void model.loadProvinces()
  }, [initialZone, model])

  return { model, state }
}

export function detectionMessage(problem?: string) {
  if (problem === 'denied') return 'Permiso de ubicación desactivado. Elegí tu zona manualmente.'
  if (problem === 'outside') return 'La detección está disponible en Argentina. Elegí tu zona manualmente.'
  if (problem) return 'No pudimos detectar tu ubicación. Elegí tu zona manualmente.'
  return ''
}
