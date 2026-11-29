import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useRef } from 'react'
import { useEnrollmentModal } from '@/features/events/context/EnrollmentModalContext'

type EnrollmentModalAutoOpenProps = {
  allowed: boolean
}

/** Abre el modal de inscripción cuando la ruta trae ?openEnrollment=1 (p. ej. desde la card del evento). */
export function EnrollmentModalAutoOpen({ allowed }: EnrollmentModalAutoOpenProps) {
  const { openEnrollment } = useLocalSearchParams<{ openEnrollment?: string }>()
  const { openCreate } = useEnrollmentModal()
  const router = useRouter()
  const handledRef = useRef(false)

  useEffect(() => {
    if (openEnrollment !== '1') {
      handledRef.current = false
      return
    }
    if (handledRef.current) return
    handledRef.current = true

    if (allowed) openCreate()
    router.setParams({ openEnrollment: '' })
  }, [allowed, openEnrollment, openCreate, router])

  return null
}
