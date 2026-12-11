import { CircleCheck, X } from 'lucide-react-native'
import { SearchFieldIcon } from '@/components/icons/SearchFieldIcon'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Keyboard, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native'
import { PlayerPersonIcon } from '@/components/icons/PlayerPersonIcon'
import { cn } from '@/lib/utils'
import { withPlayerSearchCategory } from '@/lib/player-search-label'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useEnrollmentModal } from '@/features/events/context/EnrollmentModalContext'
import { useEnrollmentForm } from '@/features/events/hooks/use-enrollment-form'
import { useEnrollmentModalKeyboard } from '@/features/events/hooks/use-enrollment-modal-keyboard'
import type { PartnerSearchScope } from '@/features/players/use-player-search'
import { useEnrollmentPlayer } from '../api/registration.api'
import { useEnrollmentSubmit } from '../hooks/use-enrollment-submit'
import { usePartnerSearch } from '../hooks/use-partner-search'
import type { EnrollablePlayer } from '../types'
import { RegistrationNotice } from './RegistrationNotice'

type EnrollmentModalProps = {
  eventId: string
  categoryId: string
  waitlist: boolean
}

function StepHeading({ step, label }: { step: number; label: string }) {
  return (
    <View className="flex-row items-center gap-2">
      <View className="h-6 w-6 items-center justify-center rounded-full bg-primary-500/10">
        <Text className="font-inter-700 text-caption text-primary-500">{step}</Text>
      </View>
      <Text className="font-inter-600 text-body-sm text-dark-900">{label}</Text>
    </View>
  )
}

function SelectedPlayerCard({
  player,
  clearable,
  onClear,
}: {
  player: EnrollablePlayer
  clearable: boolean
  onClear?: () => void
}) {
  return (
    <View className="flex-row items-center justify-between rounded-lg border border-[#b7bc33] bg-[#fafaeb] p-2">
      <View className="min-w-0 flex-1 flex-row items-center gap-2">
        <View className="h-10 w-10 items-center justify-center rounded-full bg-[#eef0c1]">
          <PlayerPersonIcon size={20} color="#C9CF38" />
        </View>
        <View className="min-w-0 flex-1">
          <Text className="font-inter-600 text-body-sm text-dark-900" numberOfLines={1}>
            {player.name}
          </Text>
          {player.category ? <Text className="font-sans text-caption text-dark-700" numberOfLines={1}>{player.category}</Text> : null}
        </View>
      </View>
      {clearable ? (
        <Pressable
          accessibilityLabel="Quitar jugador"
          onPress={onClear}
          className="h-10 w-10 items-center justify-center rounded-lg"
        >
          <X size={24} color="#605E64" />
        </Pressable>
      ) : null}
    </View>
  )
}

function PartnerPicker({ scope, playerId, previousPartnerId, onSelect }: {
  scope: PartnerSearchScope
  playerId: string
  previousPartnerId?: string
  onSelect: (player: EnrollablePlayer) => void
}) {
  const [query, setQuery] = useState('')
  const [expanded, setExpanded] = useState(false)
  const { results, players, loading } = usePartnerSearch(scope, query, expanded,
    previousPartnerId ? [playerId, previousPartnerId] : [playerId])

  return (
    <View>
      <View className="h-14 flex-row items-center gap-2 rounded-lg border border-[#929195] bg-surface px-4">
        <SearchFieldIcon size={24} color="#605e64" />
        <TextInput
          accessibilityLabel="Buscar compañero" className="min-h-6 flex-1 p-0 font-sans text-body-sm text-dark-900"
          value={query} placeholder="Buscar jugador..." placeholderTextColor="#929195"
          onFocus={() => setExpanded(true)} onChangeText={value => { setQuery(value); setExpanded(true) }}
          returnKeyType="search" onSubmitEditing={() => Keyboard.dismiss()}
        />
      </View>
      {expanded && (
        <ScrollView className="mt-1 max-h-44 rounded-lg border border-divider bg-surface" keyboardShouldPersistTaps="handled" nestedScrollEnabled>
          {loading && <Text accessibilityLiveRegion="polite" className="p-3 font-sans text-body-sm">Buscando jugadores…</Text>}
          {!loading && results.isError && (
            <Pressable accessibilityRole="button" onPress={() => void (results.isFetchNextPageError ? results.fetchNextPage() : results.refetch())}>
              <Text className="p-3 font-sans text-body-sm underline">No pudimos buscar jugadores. Reintentar</Text>
            </Pressable>
          )}
          {!loading && results.isSuccess && players.length === 0 && <Text className="p-3 font-sans text-body-sm">No encontramos jugadores.</Text>}
          {players.map(player => (
            <Pressable key={player.id} accessibilityRole="button" onPress={() => { Keyboard.dismiss(); onSelect(player) }} className="flex-row items-center gap-3 border-b border-divider p-2">
              <View className="h-10 w-10 items-center justify-center rounded-full bg-primary-500/10"><PlayerPersonIcon size={20} color="#c9cf38" /></View>
              <View className="min-w-0 flex-1">
                <Text className="font-inter-600 text-body-sm">{withPlayerSearchCategory(player.name, player.category ?? '')}</Text>
                {player.location ? <Text numberOfLines={1} className="font-sans text-caption text-dark-700">{player.location}</Text> : null}
              </View>
            </Pressable>
          ))}
          {results.hasNextPage && !results.isError && (
            <Pressable accessibilityRole="button" disabled={results.isFetchingNextPage} onPress={() => void results.fetchNextPage()}>
              <Text className="p-3 font-sans text-body-sm underline">{results.isFetchingNextPage ? 'Cargando…' : 'Ver más jugadores'}</Text>
            </Pressable>
          )}
        </ScrollView>
      )}
    </View>
  )
}

export function EnrollmentModal(props: EnrollmentModalProps) {
  const { isOpen } = useEnrollmentModal()
  return isOpen ? <EnrollmentDialog {...props} /> : null
}

function EnrollmentDialog({ eventId, categoryId, waitlist }: EnrollmentModalProps) {
  const { mode, registration, close } = useEnrollmentModal()
  const profile = useEnrollmentPlayer(mode !== 'cancel')
  const { partner, setPartner, canConfirm } = useEnrollmentForm(profile.data, registration)
  const flow = useEnrollmentSubmit(eventId, categoryId, close)
  const [height, setHeight] = useState(0)
  const { overlayPaddingTop, maxModalHeight } = useEnrollmentModalKeyboard(true, height)
  const insets = useSafeAreaInsets()

  const previousPartner = registration?.players.find(player => player.id !== profile.data?.id)
  const canSubmit = mode === 'cancel' ? registration?.isOwn : canConfirm && !profile.isError
  const title = mode === 'cancel' ? 'Cancelar inscripción' : mode === 'edit' ? 'Editar inscripción' : 'Nueva inscripción'
  const successTitle = flow.outcome?.type === 'waitlist' ? 'Inscripción recibida'
    : flow.outcome?.type === 'cancelled' ? 'Inscripción cancelada' : 'Ya estás inscripto'
  const submitLabel = mode === 'cancel' ? 'Cancelar inscripción' : 'Confirmar'
  const keepLabel = mode === 'cancel' ? 'Volver' : 'Cancelar'
  const locked = flow.submitting || Boolean(flow.error?.planLimit)
  const scope = { eventId, divisionId: categoryId, entryId: registration?.id }

  if (flow.outcome?.type === 'confirmed') {
    return (
      <Modal animationType="fade" onRequestClose={flow.close}>
        <ScrollView className="flex-1 bg-[#120f18]" contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + 48, paddingBottom: insets.bottom + 28 }}>
          <View accessibilityViewIsModal className="mx-auto w-full max-w-[402px] flex-1 items-center justify-evenly gap-8 px-10">
            <CircleCheck size={100} color="#c9cf38" />
            <View className="items-center gap-3">
              <Text className="font-inter-600 text-body-sm text-primary-500">Felicitaciones</Text>
              <Text accessibilityRole="header" className="text-center font-inter-700 text-3xl text-white">{successTitle}</Text>
              <Text className="text-center font-sans text-[#b6b5b7]">Tu pareja figura entre las inscripciones confirmadas.</Text>
            </View>
            <Button className="w-full" onPress={flow.close}>Cerrar</Button>
          </View>
        </ScrollView>
      </Modal>
    )
  }

  return (
    <Modal transparent animationType="fade" onRequestClose={flow.close}>
      <Pressable className="flex-1 items-center bg-black/40 px-4" style={{ paddingTop: overlayPaddingTop }} onPress={flow.close}>
        <Pressable
          accessibilityViewIsModal onPress={event => event.stopPropagation()}
          onLayout={event => setHeight(event.nativeEvent.layout.height)}
          className="w-full max-w-[375px] overflow-hidden rounded-2xl bg-surface"
          style={maxModalHeight ? { maxHeight: maxModalHeight } : { maxHeight: '94%' }}
        >
          <ScrollView keyboardShouldPersistTaps="handled" nestedScrollEnabled>
            <View className="h-14 flex-row items-center justify-between border-b border-divider pl-4 pr-2">
              <Text accessibilityRole="header" className="font-inter-600 text-body-sm">{flow.outcome ? successTitle : title}</Text>
              <Pressable accessibilityLabel="Cerrar" accessibilityRole="button" disabled={flow.submitting} onPress={flow.close} className="h-9 w-9 items-center justify-center rounded-lg">
                <X size={20} color="#120f18" />
              </Pressable>
            </View>
            <View className="gap-6 px-6 py-6">
              {flow.outcome?.type === 'waitlist' && (
                <>
                  <RegistrationNotice tone="info" title="Pareja en lista de espera" detail="El organizador recibió tu inscripción. Tu pareja está en lista de espera, todavía no está confirmada." />
                  <Text className="font-inter-600">{flow.outcome.entry.players.map(player => player.name).join(' / ')}</Text>
                </>
              )}
              {flow.outcome?.type === 'cancelled' && <Text className="font-sans text-body-sm">{flow.cancellationDetail}</Text>}
              {!flow.outcome && flow.error && <RegistrationNotice tone="error" title={flow.error.title} detail={flow.error.detail} />}
              {!flow.outcome && mode === 'create' && waitlist && !flow.error && (
                <RegistrationNotice tone="warning" title="Cupo completo" detail="Si confirmás, tu pareja quedará en lista de espera." />
              )}
              {!flow.outcome && mode === 'cancel' && (
                <Text className="font-sans text-body-sm">¿Querés cancelar la inscripción de {registration?.players.map(player => player.name).join(' / ')}?</Text>
              )}
              {!flow.outcome && mode !== 'cancel' && !profile.data && (
                profile.isError ? (
                  <Pressable accessibilityRole="button" onPress={() => void profile.refetch()}>
                    <Text className="font-sans text-body-sm underline">No pudimos cargar tu perfil. Reintentar</Text>
                  </Pressable>
                ) : <Text accessibilityLiveRegion="polite" className="font-sans text-body-sm">Cargando tu perfil…</Text>
              )}
              {!flow.outcome && mode !== 'cancel' && profile.data && (
                <>
                  <View className="gap-4">
                    <StepHeading step={1} label="Jugador 1" />
                    <SelectedPlayerCard player={profile.data} clearable={false} />
                  </View>
                  <View className="gap-4">
                    <StepHeading step={2} label="Jugador 2" />
                    {partner
                      ? <SelectedPlayerCard player={partner} clearable={!locked} onClear={() => { setPartner(null); flow.setError(undefined) }} />
                      : <PartnerPicker scope={scope} playerId={profile.data.id} previousPartnerId={previousPartner?.id} onSelect={setPartner} />}
                  </View>
                </>
              )}
              {flow.error?.planLimit && <Text className="font-sans text-caption text-dark-700">No se confirmó la inscripción. No se agregó la pareja a lista de espera.</Text>}
              {flow.outcome || flow.error?.planLimit ? <Button className="h-12" onPress={flow.close}>Entendido</Button> : (
                <View className="flex-row gap-3 border-t border-divider pt-4">
                  <Pressable accessibilityRole="button" disabled={flow.submitting} onPress={flow.close} className="h-10 flex-1 items-center justify-center rounded-lg bg-[#e7e7e8]">
                    <Text className="text-center font-sans text-body-sm font-medium text-dark-700">{keepLabel}</Text>
                  </Pressable>
                  <Button
                    disabled={!canSubmit} loading={flow.submitting} loadingLabel="Actualizando inscripción…"
                    onPress={() => void flow.submit(mode, profile.data?.id, partner?.id, registration?.id)}
                    className={cn('h-10 flex-1 rounded-lg px-0 disabled:opacity-100', canSubmit ? 'bg-primary-500' : 'bg-[#eef0c1]')}
                  >
                    <Text className="text-center font-sans text-body-sm font-medium text-dark-900">{submitLabel}</Text>
                  </Button>
                </View>
              )}
            </View>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  )
}
