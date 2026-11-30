import { CircleX } from 'lucide-react-native'
import { Pressable, Text, View } from 'react-native'
import { accessError } from '../api/events.api'
import { registrationAccessDenied, type useDivisionEntries } from '../api/registration.api'
import { divisionState, registrationWindow } from '../registration-state'
import type { PlayerEventCategory, PlayerEventDetail } from '../types'
import { RegistrationList } from './RegistrationList'
import { RegistrationNotice } from './RegistrationNotice'

type Props = {
  event: PlayerEventDetail
  category: PlayerEventCategory
  entries: ReturnType<typeof useDivisionEntries>
  detailError: unknown
  onRetry: () => void
}

export function CategoryRegistrationPanel({ event, category, entries, detailError, onRetry }: Props) {
  if (registrationAccessDenied(entries.error)) {
    return <Text accessibilityLiveRegion="polite" className="font-sans text-body-sm">{accessError(entries.error) ?? 'No se pudieron consultar las inscripciones de esta categoría.'}</Text>
  }

  const state = divisionState(event, category, entries.data)
  const confirmed = entries.data?.filter(entry => entry.status === 'CONFIRMED') ?? []
  const waitlist = entries.data?.filter(entry => entry.status === 'WAITLIST') ?? []
  waitlist.sort((a, b) => (a.waitlistPosition ?? Infinity) - (b.waitlistPosition ?? Infinity))
  const canManage = category.canManageRegistration === true && registrationWindow(event, category)
  const showSections = state.kind === 'waitlist' || waitlist.length > 0

  return (
    <View className="gap-2">
      {(entries.isError || Boolean(detailError)) && (
        <View className="gap-1">
          <RegistrationNotice tone="error" title="No pudimos actualizar las inscripciones" detail="Intentá volver a consultar." />
          <Pressable accessibilityRole="button" className="self-start p-2" onPress={onRetry}>
            <Text className="font-sans text-body-sm underline">Reintentar</Text>
          </Pressable>
        </View>
      )}
      {state.kind === 'closed' && <RegistrationNotice tone="closed" title="Inscripción cerrada" detail="Las inscripciones están cerradas para esta categoría." />}
      {state.kind === 'full' && <RegistrationNotice tone="warning" title="Cupo completo" detail={state.summary} />}
      {state.kind === 'waitlist' && <RegistrationNotice tone="info" title="Lista de espera" detail="Cupo completo. Las nuevas inscripciones ingresan a lista de espera." />}
      {entries.isPending && <Text accessibilityLiveRegion="polite" className="p-4 font-sans text-body-sm">Cargando inscripciones…</Text>}
      {entries.data && !entries.data.length && (
        <View className="items-center gap-1 rounded-2xl border border-divider bg-surface p-2">
          <CircleX size={20} color="#605e64" />
          <Text className="font-sans text-body-sm font-medium text-dark-700">Esperando a los jugadores</Text>
          <Text className="text-center font-sans text-caption text-dark-700">Aún no hay parejas inscriptas en el torneo.</Text>
        </View>
      )}
      {confirmed.length > 0 && (
        <>
          {showSections && <Text className="font-inter-600 text-body-sm">Confirmadas</Text>}
          <RegistrationList registrations={confirmed} canManage={canManage} />
        </>
      )}
      {waitlist.length > 0 && (
        <>
          <Text className="font-inter-600 text-body-sm">Lista de espera</Text>
          <RegistrationList registrations={waitlist} canManage={canManage} />
        </>
      )}
    </View>
  )
}
