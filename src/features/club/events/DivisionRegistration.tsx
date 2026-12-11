import { useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Pencil, Trash2 } from 'lucide-react-native'
import { divisionsKey } from './use-divisions'
import { Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button } from '@/components/ui/button'
import { PlayerPersonIcon } from '@/components/icons/PlayerPersonIcon'
import { EventIcon, push, s } from './EventShell'
import { Banner } from './division-ui'
import { formatPlayerSearchCategory, formatPlayerSearchLabel } from '@/lib/player-search-label'
import { CreatePlayerForm } from './CreatePlayerForm'
import {
  useChangeClubEntry, useCreateClubPair, usePairPlayerSearch, useSetEntryPlayerPayment,
  type useDivisionEntries, type Entry, type EntryChangeNotice, type EntryScope, type PairPlayer,
} from './club-pair-registration'

function PlayerPaymentControl({ scope, entryId, playerId, name, paid }: {
  scope: EntryScope; entryId: string; playerId: string; name: string; paid: boolean
}) {
  const payment = useSetEntryPlayerPayment(scope, entryId, playerId)
  const status = paid ? 'Pago' : 'Impago'
  return <View className="w-20 shrink-0">
    <Pressable accessibilityRole="button" accessibilityLabel={status + ' de ' + name}
      accessibilityHint={paid ? 'Desmarca el pago' : 'Marca el pago'}
      accessibilityState={{ busy: payment.isPending, disabled: payment.isPending }}
      disabled={payment.isPending} onPress={() => payment.mutate(!paid)}
      className={'min-h-11 items-center justify-center rounded-xl px-2 py-2 active:opacity-80 disabled:opacity-60 ' +
        (paid ? 'bg-[#eef0c1]' : 'bg-[#f4f3f5]')}>
      <Text className={'text-center font-inter-600 text-xs ' + (paid ? 'text-[#414600]' : 'text-[#48474e]')}>{status}</Text>
    </Pressable>
    {payment.isError && <Text accessibilityRole="alert" className="pt-1 font-sans text-xs text-[#b32222]">No se guardó. Reintentá.</Text>}
  </View>
}

export function DivisionRegistration({ scope, open, readOnly = false, admin, divisionTitle, maxPairs, substitutesAllowed, entries }: {
  scope: EntryScope; open: boolean; readOnly?: boolean; admin: boolean; divisionTitle: string; maxPairs: number; substitutesAllowed: boolean
  entries: ReturnType<typeof useDivisionEntries>
}) {
  const cache = useQueryClient()
  const [showModal, setShowModal] = useState(false)
  const [change, setChange] = useState<{ entry: Entry; editing: boolean } | null>(null)
  const [notice, setNotice] = useState<EntryChangeNotice | null>(null)
  const confirmed = entries.data?.filter(entry => entry.status === 'CONFIRMED') ?? []
  const waiting = (entries.data?.filter(entry => entry.status === 'WAITLIST') ?? [])
    .sort((a, b) => (a.waitlistPosition ?? 0) - (b.waitlistPosition ?? 0))
  const cancelled = readOnly ? entries.data?.filter(entry => entry.status === 'CANCELLED') ?? [] : []
  const full = !!entries.data && confirmed.length >= maxPairs
  const canCountPayments = entries.data && confirmed.every(entry => entry.player1Payment && entry.player2Payment)
  const paid = confirmed.reduce((total, entry) =>
    total + Number(entry.player1Payment?.paid ?? false) + Number(entry.player2Payment?.paid ?? false), 0)
  const unpaid = confirmed.length * 2 - paid

  function done(result: EntryChangeNotice) {
    setNotice(result)
    setChange(null)
    void entries.refetch()
    void cache.invalidateQueries({ queryKey: divisionsKey(scope.clubId, scope.eventId) })
  }

  function pairs(list: NonNullable<typeof entries.data>) {
    return <View className="gap-2">
      {list.map((entry, index) => <View key={entry.id} className="gap-3 rounded-2xl border border-[#dedde0] bg-white p-4">
        <Text className="font-inter-600 text-[#787e13]">#{entry.waitlistPosition ?? index + 1}</Text>
        <View>
          {[
            { id: entry.player1Id, name: entry.player1Name || 'Jugador 1', payment: entry.player1Payment },
            { id: entry.player2Id, name: entry.player2Name || 'Jugador 2', payment: entry.player2Payment },
          ].map((player, slot) => <View key={player.id || slot}
            className={'min-h-11 flex-row items-center gap-3 ' + (slot === 0 ? 'pb-2' : 'border-t border-[#e7e7e8] pt-2')}>
            <View className="flex-1 flex-row items-center gap-2.5">
              <View className="h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#f8f8e5]"><EventIcon name="pairPlayer" /></View>
              <Text className="flex-1 font-inter-600 text-sm text-dark-900">{player.name}</Text>
            </View>
            {player.payment && (entry.status === 'CANCELLED'
              ? <Text className="w-20 text-center font-inter-600 text-xs text-[#605e64]">{player.payment.paid ? 'Pago' : 'Impago'}</Text>
              : <PlayerPaymentControl scope={scope} entryId={entry.id} playerId={player.id} name={player.name} paid={player.payment.paid} />)}
          </View>)}
        </View>
        {!readOnly && <View className="flex-row gap-3">
          <Button variant="ghost" accessibilityLabel="Eliminar" className="min-h-11 flex-1 rounded-xl bg-[#fcebec] px-2"
            leftIcon={<Trash2 size={20} color="#b32222" />} onPress={() => setChange({ entry, editing: false })}>
            <Text className="font-inter-500 text-sm text-[#b32222]">Eliminar</Text>
          </Button>
          <Button variant="ghost" accessibilityLabel="Editar" className="min-h-11 flex-1 rounded-xl bg-[#fcf4e6] px-2"
            leftIcon={<Pencil size={20} color="#a56800" />} onPress={() => setChange({ entry, editing: true })}>
            <Text className="font-inter-500 text-sm text-[#865400]">Editar</Text>
          </Button>
        </View>}
      </View>)}
    </View>
  }

  return <View className="gap-3">
    {!open && !readOnly && <Banner tone="info" title="Inscripción cerrada">Podés editar o cancelar parejas hasta generar zonas y cruces.</Banner>}
    {open && !readOnly && full && <Banner tone="info" title={substitutesAllowed ? 'Lista de espera' : 'Cupo completo'}>
      {substitutesAllowed ? 'Las nuevas altas van a lista de espera.' : 'Esta categoría no admite suplentes.'}
    </Banner>}
    {notice && <Banner tone={notice.tone} title={notice.title}>{notice.detail}</Banner>}
    <View className="flex-row items-center justify-between gap-2">
      <Text accessibilityRole="header" className="font-inter-600 text-sm text-dark-900">
        {entries.data ? 'Parejas confirmadas: ' + confirmed.length + ' / ' + maxPairs : 'Inscripciones'}
      </Text>
      {open && entries.isSuccess && (!full || substitutesAllowed) && <Button style={s.button} onPress={() => {
        setNotice(null)
        setShowModal(true)
      }}>{full ? '+ Suplente' : 'Inscribir'}</Button>}
    </View>
    {canCountPayments && <Text accessibilityLiveRegion="polite" className="font-inter-500 text-xs text-[#605e64]">
      Jugadores confirmados · {paid} {paid === 1 ? 'pago' : 'pagos'} · {unpaid} {unpaid === 1 ? 'impago' : 'impagos'}
    </Text>}
    {entries.isPending && <Text accessibilityLiveRegion="polite" className="font-sans">Cargando inscripciones…</Text>}
    {entries.isError && <Banner tone="error" title="No pudimos cargar las inscripciones">
      <Button variant="secondary" style={s.soft} onPress={() => void entries.refetch()}>Reintentar</Button>
    </Banner>}
    {entries.data && !confirmed.length && !waiting.length && !cancelled.length &&
      <Text className="font-sans text-[#605e64]">Todavía no hay parejas inscriptas.</Text>}
    {!!confirmed.length && pairs(confirmed)}
    {!!waiting.length && <><Text accessibilityRole="header" className="font-inter-600 text-sm">Lista de espera</Text>{pairs(waiting)}</>}
    {!!cancelled.length && <><Text accessibilityRole="header" className="font-inter-600 text-sm">Inscripciones canceladas</Text>{pairs(cancelled)}</>}
    {!readOnly && showModal && <RegistrationDialog scope={scope} admin={admin && open} divisionTitle={divisionTitle} close={() => setShowModal(false)}
      done={entry => {
        setShowModal(false)
        done(entry.status === 'WAITLIST'
          ? { tone: 'info', title: 'Pareja en lista de espera', detail: 'La pareja quedó como suplente.' }
          : { tone: 'success', title: 'Pareja confirmada', detail: 'La pareja ya está inscripta en esta categoría.' })
      }} />}
    {!readOnly && change && <ChangeEntryDialog scope={scope} {...change} close={() => setChange(null)} done={done} />}
  </View>
}

function ChangeEntryDialog({ scope, entry, editing, close, done }: {
  scope: EntryScope; entry: Entry; editing: boolean; close: () => void; done: (notice: EntryChangeNotice) => void
}) {
  const insets = useSafeAreaInsets()
  const { partner, setPartner, busy, error, submit } = useChangeClubEntry(scope, entry, done)
  return <Modal transparent animationType="fade" onRequestClose={() => { if (!busy) close() }}>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 items-center justify-center bg-black/40 px-3.5"
      style={{ paddingTop: Math.max(insets.top, 12), paddingBottom: Math.max(insets.bottom, 12) }}>
      <View style={s.dialog} className="shrink" accessibilityViewIsModal>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.dialogContent}>
          <Text accessibilityRole="header" className="font-inter-600 text-base">{editing ? 'Cambiar compañero' : '¿Eliminar inscripción?'}</Text>
          <Text className="font-sans text-[#605e64]">{entry.displayName}</Text>
          {editing && <PlayerSlot number={2} player={partner} excludeId={entry.player1Id} disabled={busy} select={setPartner} />}
          {error && <Banner tone="error" title={error} />}
          <View style={s.row}>
            <Button variant="secondary" style={[s.soft, s.flex]} disabled={busy} onPress={close}>Volver</Button>
            <Button variant={editing ? 'primary' : 'secondary'} style={[editing ? s.button : s.danger, s.flex]} loading={busy}
              disabled={editing && !partner} onPress={() => void submit(editing)}>{editing ? 'Guardar' : 'Eliminar'}</Button>
          </View>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  </Modal>
}

function RegistrationDialog({ scope, admin, divisionTitle, close, done }: {
  scope: EntryScope; admin: boolean; divisionTitle: string; close: () => void; done: (entry: Entry) => void
}) {
  const [inviteSlot, setInviteSlot] = useState<0 | 1 | null>(null)
  const [selectionNotice, setSelectionNotice] = useState<string | null>(null)
  const inviting = useRef(false)
  const insets = useSafeAreaInsets()
  const { players, select, busy, submitting, error, submit } = useCreateClubPair(scope, done)
  function leaveInvitation() {
    if (!inviting.current) setInviteSlot(null)
  }
  function acceptInvite(player: PairPlayer, created: boolean) {
    if (inviteSlot === null) return
    select(inviteSlot, player)
    setSelectionNotice(created ? 'Jugador creado. Podés continuar con la inscripción.' : 'Jugador seleccionado.')
    setInviteSlot(null)
  }
  function dismiss() {
    if (submitting.current) return
    Keyboard.dismiss()
    if (inviteSlot !== null) leaveInvitation(); else close()
  }
  return <Modal transparent animationType="fade" onRequestClose={dismiss}>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 items-center justify-center bg-black/40 px-3.5"
      style={{ paddingTop: Math.max(insets.top, 12), paddingBottom: Math.max(insets.bottom, 12) }}>
      <View accessibilityViewIsModal className="w-full max-w-[374px] shrink overflow-hidden rounded-2xl bg-[#fefefe]">
        {inviteSlot !== null ? <CreatePlayerForm scope={scope} divisionTitle={divisionTitle} slot={inviteSlot}
          pending={inviting} teammateId={players[inviteSlot === 0 ? 1 : 0]?.playerId} close={dismiss} done={acceptInvite} /> : <>
        <View className="h-14 flex-row items-center justify-between border-b border-[#e5e5e5] pl-4 pr-2">
          <Text accessibilityRole="header" className="font-inter-600 text-sm text-dark-900">Nueva inscripción</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" disabled={busy} onPress={dismiss}
            className="h-9 w-9 items-center justify-center"><EventIcon name="modalClose" /></Pressable>
        </View>
        <ScrollView className="shrink" contentContainerStyle={{ gap: 32, padding: 24 }} keyboardShouldPersistTaps="handled">
          <Text className="font-sans text-xs text-[#605e64]">{divisionTitle} · Nueva pareja</Text>
          {error && <View className="gap-2">
            <Banner tone="error" title={error.title} icon={<EventIcon name="pairRejected" />}>{error.detail}</Banner>
            {error.planLimit && admin && <Pressable accessibilityRole="link" onPress={() => { dismiss(); push('/club/plan') }}
              className="self-center px-4 py-2"><Text className="font-inter-600 text-sm text-dark-900">Ver plan</Text></Pressable>}
          </View>}
          {selectionNotice && <Banner tone="success" title={selectionNotice} />}
          <PlayerSlot number={1} player={players[0]} excludeId={players[1]?.playerId} disabled={busy}
            create={admin ? () => setInviteSlot(0) : undefined} select={player => { select(0, player); setSelectionNotice(null) }} />
          <PlayerSlot number={2} player={players[1]} excludeId={players[0]?.playerId} disabled={busy}
            create={admin ? () => setInviteSlot(1) : undefined} select={player => { select(1, player); setSelectionNotice(null) }} />
        </ScrollView>
        <View className="mx-6 mb-7 flex-row gap-3 border-t border-[#e5e5e5] pt-4">
          <Button variant="secondary" className="h-10 flex-1 rounded-lg bg-[#e7e7e8]" disabled={busy} onPress={dismiss}>Cancelar</Button>
          <Button className="h-10 flex-1 rounded-lg disabled:bg-[#eef0c1] disabled:opacity-100"
            loading={busy} loadingLabel="Confirmando inscripción…" disabled={busy || !players[0] || !players[1]}
            onPress={() => { Keyboard.dismiss(); setSelectionNotice(null); void submit() }}>Confirmar</Button>
        </View>
        </>}
      </View>
    </KeyboardAvoidingView>
  </Modal>
}

function PlayerSlot({ number, player, excludeId, disabled, select, create }: {
  number: number; player: PairPlayer | null; excludeId?: string; disabled: boolean
  select: (player: PairPlayer | null) => void; create?: () => void
}) {
  const [query, setQuery] = useState('')
  const search = usePairPlayerSearch(query, excludeId, !player && !disabled)
  const results = search.data?.items.filter(item => item.playerId !== excludeId) ?? []
  return <View className="gap-4">
    <View className="flex-row items-center gap-2">
      <View className="h-6 w-6 items-center justify-center rounded-full bg-[#f8f8e5]">
        <Text className="font-sans text-xs text-[#919619]">{number}</Text>
      </View>
      <Text className="font-inter-600 text-sm text-dark-900">Jugador {number}</Text>
    </View>
    {player ? <View className="h-14 flex-row items-center gap-2 rounded-lg border border-[#b7bc33] bg-[#fafaeb] px-2">
      <View className="h-10 w-10 items-center justify-center rounded-full bg-[#eef0c1]"><EventIcon name="pairPlayer" /></View>
      <View className="min-w-0 flex-1">
        <Text numberOfLines={1} className="font-inter-600 text-sm text-dark-900">{player.firstName} {player.lastName}</Text>
        {formatPlayerSearchCategory(player) ? <Text numberOfLines={1} className="font-sans text-xs text-[#605e64]">{formatPlayerSearchCategory(player)}</Text> : null}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={'Quitar jugador ' + number} disabled={disabled}
        onPress={() => select(null)} className="h-9 w-9 items-center justify-center"><EventIcon name="modalClose" /></Pressable>
    </View> : <View className="gap-1">
      <View className="h-14 flex-row items-center gap-2 rounded-lg border border-[#b7bc33] px-4">
        <EventIcon name="pairSearch" />
        <TextInput accessibilityLabel={'Buscar jugador ' + number} value={query} onChangeText={setQuery} editable={!disabled}
          placeholder="Buscar jugador…" placeholderTextColor="#929195" autoCorrect={false} returnKeyType="search"
          className="flex-1 p-0 font-sans text-sm text-dark-900" />
      </View>
      {query.trim().length >= 2 && search.isFetching && <Text accessibilityLiveRegion="polite" className="p-2 font-sans">Buscando…</Text>}
      {search.isError && <Pressable accessibilityRole="button" className="p-2" onPress={() => void search.refetch()}>
        <Text className="font-sans text-sm underline">No pudimos buscar jugadores. Reintentar</Text>
      </Pressable>}
      {search.isSuccess && results.length === 0 && <View accessibilityLiveRegion="polite"
        className="mt-3 rounded-lg border border-[#e7e7e8] bg-[#f6f6f6] p-3">
        <Text className="font-inter-600 text-sm text-dark-900">Sin resultados</Text>
        <Text className="font-sans text-sm text-[#605e64]">No encontramos jugadores.</Text>
      </View>}
      {results.length > 0 && <View className="rounded-lg border border-[#e7e7e8]">
        {results.map(item => <Pressable key={item.playerId} accessibilityRole="button"
          onPress={() => { select(item); setQuery(''); Keyboard.dismiss() }} className="min-h-10 flex-row items-center gap-2 p-2">
          <PlayerPersonIcon size={16} />
          <View className="flex-1">
            <Text className="font-sans text-sm text-dark-900">{formatPlayerSearchLabel(item)}</Text>
            {item.city && <Text className="font-sans text-xs text-[#605e64]">{item.city}</Text>}
          </View>
        </Pressable>)}
      </View>}
      {create && <Button variant="ghost" disabled={disabled} onPress={() => { Keyboard.dismiss(); create() }} className="mt-2">Crear jugador</Button>}
    </View>}
  </View>
}
