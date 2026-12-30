import { Skeleton } from '@/components/ui/skeleton'
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react'
import { ActivityIndicator, BackHandler, Pressable, ScrollView, Text, View } from 'react-native'
import { Redirect, useLocalSearchParams } from 'expo-router'
import { useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { SearchFieldIcon } from '@/components/icons/SearchFieldIcon'
import { SessionUnverified } from '@/features/auth/SessionUnverified'
import { hubNotice } from './hub-model'
import { clubEvents } from './event-api'
import { publicTournamentKey } from '@/features/public-tournaments/api'
import { EventCard as TournamentCard } from '@/features/events/components/EventCard'
import { getEventStatusChip } from '@/features/events/event-status-chip'
import { canEditEvent, eventWrite, rankingAnnualLabel, withUploadedFlyer, withoutFlyer } from './event-model'
import { EventRankingChoice } from './EventRankingChoice'
import { EventFlyerCover } from '@/features/events/components/EventFlyerCover'
import { EventFlyerField } from './EventFlyerField'
import { useRegistrationActions, useRegistrationWindow } from './registration-window'
import { RegistrationWindowFields } from './EventRegistrationControls'
import { EventHubActions } from './EventHubActions'
import { actionsByStatus } from './event-hub-actions'
import { Banner } from './division-ui'
import {
  availableInfrastructure, customNotice, eventDates, eventPrice, presets, toggleChoice, toggleVenue,
  validEventDates, validInfrastructure, venueLocation, type ClubEvent, type ClubEventDetail, type EventDraft,
} from './event-model'
import { detailKey, listKey, useEventDetail, useEventList, useEventSearch, useEventWizard } from './use-club-events'
import { Copy, EventIcon, Field, Icon, Notice, ROOT, Retry, Shell, push, replace, s, useManualRefresh } from './EventShell'
import { DivisionWizard } from './DivisionWizard'
import { DivisionScreen, DivisionsSection, useHubRefetch } from './DivisionsSection'
import { DivisionFixture } from './DivisionFixture'
import { TournamentGenerationDialog } from './TournamentGenerationDialog'
import { activeDivisions, initialPlan, resumePlan, type DivisionPlan } from './division-model'
import { divisionsKey, useDivisions } from './use-divisions'

export function ClubEventsScreen() {
  const params = useLocalSearchParams<{ eventId?: string; parts?: string[]; partido?: string | string[] }>()
  const { user, destination, phase } = useAuth()
  if (phase === 'checking') return <ActivityIndicator accessibilityLabel="Validando sesión" />
  if (phase === 'unverified') return <SessionUnverified />
  if (phase !== 'ready') return <Redirect href="/login" />
  if (destination?.kind !== 'club') return <Redirect href="/events" />
  const clubId = destination.clubId
  const context = user?.accessContexts?.find(context => context.activity === 'CLUB' && context.clubId === clubId)
  if (!context?.permissions?.includes('MANAGE_TOURNAMENTS')) return <Shell title="Eventos"><Notice error>No tenés permiso para gestionar los eventos de este club.</Notice></Shell>
  const inactive = context.clubStatus === 'INACTIVE'
  if (params.eventId === 'new') return inactive ? <Redirect href="/club/events" /> : <Wizard key={clubId} clubId={clubId} />
  const parts = Array.isArray(params.parts) ? params.parts : params.parts ? [params.parts] : []
  const focusedMatch = typeof params.partido === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(params.partido)
    ? params.partido.toLowerCase() : undefined
  if (params.eventId) return <EventScreen key={clubId + ':' + params.eventId + ':' + parts.join('/') + ':' + (focusedMatch ?? '')}
    clubId={clubId} eventId={params.eventId} parts={parts} inactive={inactive} focusedMatch={focusedMatch} />
  return <EventList key={clubId} clubId={clubId} inactive={inactive} />
}






function EventList({ clubId, inactive }: { clubId: string; inactive: boolean }) {
  const query = useEventList(clubId)
  const search = useEventSearch(query.data ?? [])
  const refresh = useManualRefresh(query.refetch)
  return <Shell title="Eventos" refresh={refresh} footer={!inactive && <Button style={s.button} onPress={() => push(ROOT + '/new')}>Crear evento</Button>}>
    {inactive && <Notice>El club está inactivo. Podés consultar sus eventos.</Notice>}
    <View>
      <Input accessibilityLabel="Buscar eventos" placeholder="Buscar eventos" value={search.search}
        onChangeText={search.setSearch} style={s.search} />
      <View pointerEvents="none" style={s.searchIcon}><SearchFieldIcon /></View>
    </View>
    {query.isPending && <Skeleton accessible accessibilityLabel="Cargando eventos" style={s.gap}>
      {[1, 2].map(item => <View key={item} style={s.skeleton} />)}
    </Skeleton>}
    {query.isError && <Retry retry={() => void query.refetch()}>No pudimos cargar los eventos.</Retry>}
    {query.data && search.searching && <View accessibilityLiveRegion="polite" style={[s.notice, s.info]}>
      <EventIcon name="listDate" /><View style={s.flex}><Copy strong>Buscando eventos</Copy><Copy small muted>Esperá un momento.</Copy></View>
    </View>}
    {query.data && !search.searching && search.events.length === 0 && <View style={s.empty}>
      <Copy strong>{search.search.trim() ? 'Sin resultados' : 'Todavía no hay eventos'}</Copy>
      {search.search.trim() ? <Copy muted>Probá otra búsqueda.</Copy> : !inactive && <Copy muted>Creá un evento para empezar.</Copy>}
      {search.search.trim() !== '' && <Button variant="secondary" style={s.soft} onPress={() => search.setSearch('')}>Limpiar búsqueda</Button>}
    </View>}
    {search.events.map(event => <EventCard key={event.id} event={event} />)}
  </Shell>
}

function EventCard({ event }: { event: ClubEvent }) {
  const location = venueLocation(event.venues)
  return <View style={s.eventCard}>
    <EventFlyerCover flyerUrl={event.flyerUrl} title={event.name} style={s.coverSize} flyerPositionY={event.flyerPositionY}
      gradient={{ colors: ['#e5e8a0', '#eef0c1'], start: { x: 0, y: 0 }, end: { x: 1, y: 1 } }} overlayStyle={s.coverOverlay}>
      <View style={[s.badge, { backgroundColor: getEventStatusChip(event.status).backgroundColor }]}><Copy small>{getEventStatusChip(event.status).label}</Copy></View>
    </EventFlyerCover>
    <View style={s.eventContent}>
      <View style={s.row}>
        <Text className="font-inter-600" style={[s.strong, s.flex]}>{event.name}</Text>
        {canEditEvent(event.status) && <Pressable accessibilityRole="link" accessibilityLabel={'Editar ' + event.name}
          style={s.edit} onPress={() => push(ROOT + '/' + event.id + '/edit')}><Icon name="edit" /></Pressable>}
      </View>
      <Copy muted>{event.venues.map(venue => venue.name).join(' y ')}</Copy>
      {location !== '' && <View style={s.row}><EventIcon name="listPin" /><Copy small muted>{location}</Copy></View>}
      <View style={s.row}><EventIcon name="listDate" /><Copy small muted>{eventDates(event.startDate, event.endDate)}</Copy></View>
      <Pressable accessibilityRole="link" onPress={() => push(ROOT + '/' + event.id)} style={s.linkRow}>
        <Text className="font-inter-600" style={s.link}>Ver detalles</Text><EventIcon name="listArrow" />
      </Pressable>
    </View>
  </View>
}



/** `parts`: [] hub · ['edit'] · ['divisions', 'new'] · ['divisions', id] · ['divisions', id, 'edit']. */
function divisionRoute(parts: string[]) {
  if (parts[0] !== 'divisions' || parts.length < 2 || parts.length > 3) return null
  if (parts[1] === 'new') return parts.length === 2 ? { divisionId: null, mode: 'new' as const } : null
  if (parts.length === 3 && parts[2] !== 'edit') return null
  return { divisionId: parts[1], mode: parts.length === 3 ? 'edit' as const : 'view' as const }
}

function EventScreen({ clubId, eventId, parts, inactive, focusedMatch }: {
  clubId: string; eventId: string; parts: string[]; inactive: boolean; focusedMatch?: string
}) {
  const query = useEventDetail(clubId, eventId)
  const refresh = useManualRefresh(useHubRefetch(clubId, eventId))
  const event = query.data
  if (!inactive && event && parts[0] === 'edit' && canEditEvent(event.status)) return <Wizard clubId={clubId} event={event} />
  const fixture = parts[0] === 'divisions' && parts[2] === 'matches'
    && (parts.length === 3 || (parts.length === 4 && parts[3] === 'unscheduled'))
  if (event && fixture) return <DivisionFixture key={parts.join('/')} clubId={clubId} event={event}
    divisionId={parts[1]} initiallyUnscheduled={parts[3] === 'unscheduled'}
    focusedMatch={parts[3] ? undefined : focusedMatch} inactive={inactive} />
  const division = divisionRoute(parts)
  if (event && division?.mode === 'view') return <DivisionFixture clubId={clubId} event={event}
    divisionId={division.divisionId} initiallyUnscheduled={false} inactive={inactive} />
  if (event && division) return <DivisionScreen clubId={clubId} event={event} divisionId={division.divisionId} inactive={inactive} />
  const loadError = query.isError && <View style={s.hubGap}>
    <Notice error><Text className="font-inter-600">No pudimos cargar el evento</Text>{'\n'}Volvé a intentar para ver su información.</Notice>
    <Button style={s.button} onPress={() => void query.refetch()}>Reintentar</Button>
  </View>
  if (event) return <EventHub clubId={clubId} event={event} loadError={loadError} refresh={refresh} inactive={inactive} />
  return <Shell title="Gestión del evento" hub refresh={refresh} back={() => replace(ROOT)}>
    {query.isPending && <Banner tone="loading" title="Cargando evento">Estamos buscando los datos del evento.</Banner>}
    {loadError}
  </Shell>
}

function HubSummary({ event }: { event: ClubEventDetail }) {
  const venue = [event.venues.map(item => item.name).join(' y '), venueLocation(event.venues)].filter(Boolean).join(' · ')
  return <TournamentCard detail clubHub event={{
    id: event.id, status: event.status, title: event.name, club: '',
    locationName: venue, dateLabel: eventDates(event.startDate, event.endDate),
    priceLabel: event.entryFee == null ? undefined : eventPrice(event.entryFee), flyerUrl: event.flyerUrl, flyerPositionY: event.flyerPositionY,
    rankingLabel: rankingAnnualLabel(event.awardsRankingPoints),
  }} />
}

function EventHub({ clubId, event, loadError, refresh, inactive }: {
  clubId: string; event: ClubEventDetail; loadError: ReactNode; inactive: boolean;
  refresh: { refreshing: boolean; onRefresh: () => void }
}) {
  const cache = useQueryClient()
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null)
  const categoriesOffset = useRef(0)
  const [sheet, setSheet] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const [generation, setGeneration] = useState(false)
  const divisions = useDivisions(clubId, event.id)
  const active = activeDivisions(divisions.data ?? [])
  const canGenerate = !inactive && event.status === 'INSCRIPTION_CLOSED'
  const schedulesPending = event.status === 'IN_PROGRESS' && event.schedulingMode === 'MANUAL'
    && active.some(division => division.status === 'IN_PROGRESS' && (division.unscheduledMatchCount ?? 0) > 0)
  const pending = useRef(false)
  const actions = useRegistrationActions(clubId, event.id)
  const notice = hubNotice(event)
  const openConfirm = () => { setError(false); setSheet(false); setConfirm(true) }

  async function cancel() {
    if (pending.current) return
    pending.current = true
    setBusy(true)
    setError(false)
    try {
      const saved = await clubEvents.cancel(clubId, event.id)
      await cache.cancelQueries({ queryKey: detailKey(clubId, event.id) })
      cache.setQueryData(detailKey(clubId, event.id), saved)
      void cache.invalidateQueries({ queryKey: listKey(clubId) })
      void cache.invalidateQueries({ queryKey: publicTournamentKey })
      void cache.invalidateQueries({ queryKey: divisionsKey(clubId, event.id) })
      setConfirm(false)
    } catch {
      setError(true)
    } finally {
      pending.current = false
      setBusy(false)
    }
  }

  return <Shell title="Gestión del evento" hub back={() => replace(ROOT)} refresh={refresh} scrollRef={scroll}
    headerAction={!loadError && actionsByStatus[event.status].length > 0 && <Pressable accessibilityRole="button" accessibilityLabel="Acciones del evento"
      accessibilityState={{ expanded: sheet }} onPress={() => { actions.clearError(); setSheet(true) }} style={s.more}>
      <EventIcon name="hubMenu" />
    </Pressable>}>
    {loadError}
    <HubSummary event={event} />
    {schedulesPending && <View accessibilityLiveRegion="polite" style={[s.notice, s.hubWarning]}><EventIcon name="hubScheduleNotice" /><View style={s.flex}><Copy strong>Horarios a definir</Copy><Copy small muted>
      Quedan partidos sin programar. Asignalos desde la categoría que los tiene pendientes.</Copy></View></View>}
    {notice && <View accessibilityLiveRegion="polite" style={[s.notice, s.hubNeutral]}>
      <EventIcon name="hubCancelled" />
      <View style={s.flex}><Text className="font-inter-600" style={s.copy}>{notice.title}</Text>
        <Copy small muted>{notice.detail}</Copy></View>
    </View>}
    <EventHubActions event={event} actions={actions} categoryCount={divisions.isSuccess ? active.length : undefined}
      inactive={inactive} open={sheet && !loadError && actionsByStatus[event.status].length > 0} close={() => setSheet(false)}
      cancel={openConfirm} generate={() => setGeneration(true)}
      confirmation={confirm ? (
        <View style={s.overlay}><View style={s.dialog} accessibilityViewIsModal>
            <View style={s.dialogHeader}><Copy strong>¿Cancelar este evento?</Copy>
              <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" disabled={busy} onPress={() => setConfirm(false)}><EventIcon name="modalClose" /></Pressable></View>
            <View style={s.dialogContent}>
              <Copy strong>{event.name}</Copy>
              <Copy muted>El evento quedará cancelado. Se conservarán su historial y las inscripciones existentes.</Copy>
              {busy && <Banner tone="loading" title="Cancelando evento">Esperá un momento para conocer el resultado.</Banner>}
              {error && <Banner tone="error" title="No pudimos cancelar el evento.">El evento conserva su estado. Volvé a intentar.</Banner>}
              <View style={s.row}>
                <Button variant="secondary" style={[s.soft, s.flex]} disabled={busy} onPress={() => setConfirm(false)}>Volver</Button>
                <Button variant="secondary" style={[s.danger, s.flex]} className={busy ? 'disabled:opacity-100' : undefined} loading={busy} loadingLabel="Cancelando evento" onPress={() => void cancel()}>
                  <Text className="font-inter-500" style={s.dangerText}>Cancelar evento</Text>
                </Button>
              </View>
            </View>
          </View></View>
      ) : undefined} closeConfirmation={() => { if (!busy) setConfirm(false) }}
      showCategories={() => scroll.current?.scrollTo({ y: categoriesOffset.current })}
      edit={() => push(ROOT + '/' + event.id + '/edit')} />
    <View onLayout={({ nativeEvent }) => { categoriesOffset.current = nativeEvent.layout.y }}>
      <DivisionsSection clubId={clubId} event={event} inactive={inactive || actions.busy || busy} />
    </View>
    {generation && canGenerate && <TournamentGenerationDialog clubId={clubId} event={event} divisions={active}
      close={() => setGeneration(false)} />}

  </Shell>
}

function Choice({ label, checked, onPress, radio = false, subtitle }: {
  label: string; checked: boolean; onPress: () => void; radio?: boolean; subtitle?: string
}) {
  return <Pressable accessibilityRole={radio ? 'radio' : 'checkbox'} accessibilityState={{ checked }} onPress={onPress}
    style={[s.choice, radio && s.radio, radio && checked && s.selected]}>
    {!radio && <View style={[s.checkbox, checked && s.checked]}>{checked && <Text style={s.check}>✓</Text>}</View>}
    <View style={s.flex}><Copy strong={radio} muted={!radio}>{label}</Copy>{subtitle && <Copy muted>{subtitle}</Copy>}</View>
    {radio && <View style={[s.circle, checked && s.activeCircle]}>{checked && <View style={s.dot} />}</View>}
  </Pressable>
}

function Wizard({ clubId, event }: { clubId: string; event?: ClubEventDetail }) {
  const cache = useQueryClient()
  const { step, setStep, draft, setDraft, calendar, preview, infrastructure } = useEventWizard(clubId, event)
  const registration = useRegistrationWindow(event, true)
  const [showVenues, setShowVenues] = useState(false)
  const [invalid, setInvalid] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const [flyerUploading, setFlyerUploading] = useState(false)
  const [plan, setPlan] = useState<DivisionPlan>(initialPlan)
  const pending = useRef(false)
  const options = infrastructure.data ?? []
  const selected = options.filter(venue => draft.venueIds.includes(venue.id))
  const available = availableInfrastructure(draft, options)
  const removedResources = available.venueIds.length !== draft.venueIds.length ||
    available.courtIds.length !== draft.courtIds.length
  const set = (values: Partial<EventDraft>) => setDraft(current => ({ ...current, ...values }))
  const back = () => {
    if (pending.current) return
    if (step > 1) setStep(step - 1)
    else replace(event ? ROOT + '/' + event.id : ROOT)
  }
  useEffect(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (pending.current) return true
      if (step <= 1 || step >= 4) return false
      setStep(step - 1)
      return true
    })
    return () => listener.remove()
  }, [step, setStep])

  async function next() {
    if (pending.current || flyerUploading) return
    if (step === 1 && (!validEventDates(draft) || registration.draftError)) {
      setInvalid(true)
      return
    }
    if (step < 3) {
      setStep(step + 1)
      return
    }
    if (!event) {
      setPlan(current => ({ ...resumePlan(current), step: 4 }))
      setStep(4)
      return
    }
    pending.current = true
    setBusy(true)
    setError(false)
    try {
      const saved = await clubEvents.update(clubId, event.id, { ...eventWrite(draft), ...registration.draftWindow })
      await cache.cancelQueries({ queryKey: detailKey(clubId, event.id) })
      cache.setQueryData(detailKey(clubId, event.id), saved)
      void cache.invalidateQueries({ queryKey: listKey(clubId) })
      void cache.invalidateQueries({ queryKey: publicTournamentKey })
      replace(ROOT + '/' + event.id)
    } catch {
      setError(true)
    } finally {
      pending.current = false
      setBusy(false)
    }
  }

  if (step === 4 && !event) return <DivisionWizard clubId={clubId} draft={draft} registration={registration.draftWindow}
    back={back} plan={plan} setPlan={setPlan} />
  const disabled = step === 1 && flyerUploading || step === 2 && !draft.playCalendarPreset || step === 3 &&
    (!infrastructure.data || !validInfrastructure(draft, infrastructure.data))
  return <Shell title={event ? 'Editar evento' : 'Crear evento'} wizard back={back}
    footer={step < 4 && <View style={{ gap: 8 }}>{event && <Button variant="secondary" style={s.soft} disabled={busy} onPress={() => replace(ROOT + '/' + event.id)}>Volver sin guardar</Button>}<Button style={s.button} className={busy ? 'disabled:opacity-100' : undefined} disabled={disabled} loading={busy} loadingLabel="Guardando evento" onPress={() => void next()}>{event && step === 3 ? 'Guardar' : 'Siguiente'}</Button></View>}>
    <Copy muted>Paso {step} de {event ? 3 : 6}</Copy>
    {step === 1 && <>
      <Copy strong>Datos del evento</Copy>
      <Field label="Nombre del evento"><Input style={s.field} accessibilityLabel="Nombre del evento" maxLength={255} value={draft.name} onChangeText={name => set({ name })} /></Field>
      <Field label="Fecha de inicio"><Input style={s.field} accessibilityLabel="Fecha de inicio, año mes día" placeholder="AAAA-MM-DD" maxLength={10} value={draft.startDate} onChangeText={startDate => set({ startDate })} /></Field>
      <Field label="Fecha de finalización"><Input style={s.field} accessibilityLabel="Fecha de finalización, año mes día" placeholder="AAAA-MM-DD" maxLength={10} value={draft.endDate} onChangeText={endDate => set({ endDate })} /></Field>
      {invalid && !validEventDates(draft) && <Notice error>Completá el nombre y las fechas. La fecha de finalización debe ser igual o posterior al inicio.</Notice>}
      <View style={s.gap}>
        <Copy strong>Ventana de inscripción (opcional)</Copy>
        <RegistrationWindowFields form={registration} />
        {invalid && registration.draftError && <Notice error>{registration.draftError}</Notice>}
      </View>
      <EventRankingChoice value={draft.awardsRankingPoints} onChange={awardsRankingPoints => set({ awardsRankingPoints })} />
      <EventFlyerField clubId={clubId} flyerUrl={draft.flyerUrl} flyerPositionY={draft.flyerPositionY} onUploadingChange={setFlyerUploading}
        onUploaded={(media, position) => setDraft(current => withUploadedFlyer(current, media, position))}
        onRemove={() => setDraft(current => withoutFlyer(current, event))} />
    </>}
    {step === 2 && <>
      <Copy strong>Calendario de juego</Copy>
      <Copy muted>{eventDates(draft.startDate, draft.endDate)} · Horario base del club</Copy>
      {presets.map(preset => <Choice key={preset.value} radio label={preset.title} subtitle={preset.subtitle}
        checked={draft.playCalendarPreset === preset.value} onPress={() => set({ playCalendarPreset: preset.value })} />)}
      {draft.playCalendarPreset === 'CUSTOM' && <Notice>{customNotice}</Notice>}
      {preview.isFetching && <ActivityIndicator accessibilityLabel="Consultando horarios" color="#a9b12b" />}
      {preview.isError && <Retry retry={() => void preview.refetch()}>No pudimos consultar los horarios.</Retry>}
      {calendar && draft.playCalendarPreset !== 'CUSTOM' && <Notice success={calendar.status === 'COMPLETE'}>
        <Text className="font-inter-600">{calendar.status === 'COMPLETE' ? 'Calendario completo' : 'Horarios a confirmar'}</Text>
        {calendar.days.slice(0, 3).map(day => '\n' + eventDates(day.date, day.date) + ' · ' + day.intervals.map(interval => interval.open.slice(0, 5) + '–' + interval.close.slice(0, 5)).join(' y '))}
      </Notice>}
    </>}
    {step === 3 && <>
      <Copy strong>Sedes y canchas</Copy>
      <Copy muted>Seleccioná al menos una sede y una cancha para continuar.</Copy>
      {infrastructure.isPending && <ActivityIndicator accessibilityLabel="Cargando sedes y canchas" color="#a9b12b" />}
      {infrastructure.isError && <Retry retry={() => void infrastructure.refetch()}>No pudimos cargar las sedes.</Retry>}
      {infrastructure.data?.length === 0 && <Notice>No hay sedes activas en el club.</Notice>}
      {infrastructure.data && infrastructure.data.length > 0 && <>
        <Copy muted>{selected.length} sedes · {draft.courtIds.length} canchas seleccionadas</Copy>
        <Button variant="secondary" style={s.soft} accessibilityState={{ expanded: showVenues }} onPress={() => setShowVenues(!showVenues)}>Agregar sede</Button>
        {showVenues && <View style={s.venue}>{infrastructure.data.map(venue => <Choice key={venue.id} label={venue.name} checked={draft.venueIds.includes(venue.id)}
          onPress={() => setDraft(current => toggleVenue(current, venue))} />)}</View>}
        {selected.map(venue => <View key={venue.id} style={s.venue}>
          <Copy strong>{venue.name} · {venue.courts.length} canchas</Copy>
          {venue.courts.length === 0 && <Copy muted>Esta sede no tiene canchas activas.</Copy>}
          {venue.courts.map(court => <Choice key={court.id} label={court.name} checked={draft.courtIds.includes(court.id)}
            onPress={() => { if (!pending.current) setDraft(current => ({ ...current, courtIds: toggleChoice(current.courtIds, court.id) })) }} />)}
        </View>)}
        {removedResources && <Retry retry={() => set(available)}>Hay recursos que ya no están disponibles.</Retry>}
      </>}
      {error && <Notice error>No pudimos guardar el evento. Tus cambios siguen disponibles para reintentar.</Notice>}
    </>}
  </Shell>
}


