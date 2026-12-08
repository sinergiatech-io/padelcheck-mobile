import { useEffect, useRef, useState } from 'react'
import { BackHandler, Modal, Pressable, StyleSheet, Text, View } from 'react-native'
import { useQueryClient } from '@tanstack/react-query'
import { Ban } from 'lucide-react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/context/AuthContext'
import { publicTournamentKey } from '@/features/public-tournaments/api'
import { entriesKey } from './club-pair-registration'
import { Copy, EventIcon, ROOT, Shell, push, replace, s } from './EventShell'
import { divisionApi } from './division-api'
import { DivisionFixture } from './DivisionFixture'
import {
  activeDivisions, catalogNames, savedTitle, criterionLabel, divisionTitle, divisionWrite, emptySelection, errorCode, limitReason, planLimitRemaining,
  remainingQuota, selectionSize, selectionSummary, toSelection, toWrites, validCriterion, validMaxPairs,
  validSelection, type Division, type Selection,
} from './division-model'
import { Banner, CatalogState, CriterionFields, DivisionCard, LimitBanner, QuotaFields, d } from './division-ui'
import { canEditEvent, type ClubEventDetail } from './event-model'
import { categoryCount } from './hub-model'
import { categoryFixtureHint, categoryHint, categoryOccupancy } from './event-hub-actions'
import { minimumConfirmedPairs } from './tournament-generation'
import { detailKey, listKey } from './use-club-events'
import { divisionsKey, limitKey, useCatalog, useDivisionLimit, useDivisions } from './use-divisions'

/** One-shot «Cambios guardados» notice for the hub the editor returns to (navigation params stay clean). */
const savedNotice = new Set<string>()

function useAdmin(clubId: string) {
  const { user } = useAuth()
  return user?.accessContexts?.find(context => context.activity === 'CLUB' && context.clubId === clubId)?.role === 'CLUB_ADMIN'
}

function useRefreshEvent(clubId: string, eventId: string) {
  const cache = useQueryClient()
  return () => Promise.all([
    cache.invalidateQueries({ queryKey: divisionsKey(clubId, eventId) }),
    cache.invalidateQueries({ queryKey: limitKey(clubId, eventId) }),
    cache.invalidateQueries({ queryKey: detailKey(clubId, eventId) }),
    cache.invalidateQueries({ queryKey: listKey(clubId) }),
  ])
}

/**
 * Hub pull-to-refresh (MN3): one gesture re-reads the event, its categories and the plan limit.
 * Failures are reported by each query; the native indicator always stops.
 */
export function useHubRefetch(clubId: string, eventId: string) {
  const cache = useQueryClient()
  return () => Promise.allSettled([
    cache.refetchQueries({ queryKey: detailKey(clubId, eventId), exact: true }),
    cache.refetchQueries({ queryKey: divisionsKey(clubId, eventId), exact: true }),
    cache.refetchQueries({ queryKey: limitKey(clubId, eventId), exact: true }),
  ])
}

/** Hub «Categorías» (KAN-254 vocabulary): loading, error + retry, empty, one/many, cancelled history. */
export function DivisionsSection({ clubId, event, inactive }: { clubId: string; event: ClubEventDetail; inactive: boolean }) {
  const admin = useAdmin(clubId)
  const editable = !inactive && canEditEvent(event.status)
  const registrationClosed = event.status === 'INSCRIPTION_CLOSED'
  const divisions = useDivisions(clubId, event.id)
  const limit = useDivisionLimit(clubId, event.id, editable)
  const refresh = useRefreshEvent(clubId, event.id)
  const [cancelling, setCancelling] = useState<Division | null>(null)
  const [cancelled, setCancelled] = useState(false)
  const [saved] = useState(() => savedNotice.delete(event.id))

  const all = divisions.data ?? []
  const active = activeDivisions(all)
  const mustKeepDivision = event.status === 'PUBLISHED' && active.length === 1
  const history = all.filter(division => division.status === 'CANCELLED')
  const remaining = remainingQuota(limit.data, active.length)
  const atLimit = editable && remaining === 0
  const base = ROOT + '/' + event.id + '/divisions'

  return <View style={s.gap} accessibilityLabel="Categorías">
    {saved && !cancelled && <Banner tone="success" title="Cambios guardados">La categoría se actualizó.</Banner>}
    {cancelled && <Banner tone="success" title="Categoría cancelada">Podés consultarla en el historial del evento.</Banner>}
    <View style={s.categoryHeader}>
      <Text accessibilityRole="header" className="font-inter-600" style={s.sectionTitle}>Categorías</Text>
      {divisions.data && active.length > 0
        && <Text className="font-sans" style={d.hint}>{categoryCount(active.length)}</Text>}
    </View>
    {divisions.data && active.length > 0 && <Copy small muted>{categoryHint[event.status]}</Copy>}
    {divisions.isPending && <Banner tone="loading" title="Cargando categorías">Estamos consultando la configuración del evento.</Banner>}
    {divisions.isError && <>
      <Banner tone="error" title={divisions.data ? 'No pudimos actualizar las categorías' : 'No pudimos cargar las categorías'}>
        {divisions.data ? 'Mostramos lo último que cargamos. Deslizá hacia abajo o reintentá.' : 'Volvé a intentar para consultar y gestionar las categorías.'}
      </Banner>
      <Button variant="secondary" style={s.soft} onPress={() => void divisions.refetch()}>Reintentar</Button>
    </>}
    {divisions.isSuccess && active.length === 0 && <View style={s.categoriesEmpty}><EventIcon name="hubEmpty" />
      <Text className="font-inter-500" style={d.muted}>{history.length > 0 ? 'No hay categorías activas' : 'Todavía no hay categorías'}</Text>
      {editable && <Text className="font-sans" style={s.categoryHint}>Agregá una categoría para publicar el evento o abrir la inscripción.</Text>}
    </View>}
    {active.map(division => {
      const title = savedTitle(division)
      const fixture = division.status === 'IN_PROGRESS' || division.status === 'FINISHED'
      const target = base + '/' + division.id + (fixture ? '/matches' : '')
      const unscheduled = event.status === 'IN_PROGRESS' && event.schedulingMode === 'MANUAL'
        ? division.unscheduledMatchCount ?? 0 : 0
      const closed = registrationClosed && division.status === 'INSCRIPTION_CLOSED'
      const count = division.confirmedPairCount
      return <View key={division.id} style={s.eventCard}>
        <Pressable accessibilityRole="link" onPress={() => push(target)} style={fixtureStyles.card}>
          <View style={fixtureStyles.body}>
            <Copy strong>{title}</Copy>
            <View style={s.row}>
              <EventIcon name="fixturePairs" />
              <View style={s.flex}><Copy muted>{categoryOccupancy(division, event.status)}
                {fixture && categoryFixtureHint(event.status, unscheduled)}</Copy></View>
            </View>
          </View>
          <EventIcon name="fixtureArrow" />
        </Pressable>
        {!inactive && unscheduled > 0 && <View style={fixtureStyles.action}>
          <Button size="lg" style={fixtureStyles.button} onPress={() => push(target + '/unscheduled')}>Asignar horarios</Button>
        </View>}
        {closed && <View style={fixtureStyles.action}>
          {count != null && count < minimumConfirmedPairs && <Text className="font-sans" style={[d.hint, s.dangerText]}>
            Mínimo de {minimumConfirmedPairs} parejas confirmadas.
          </Text>}
          {!inactive && <Pressable accessibilityRole="button" accessibilityLabel={'Cancelar categoría ' + title}
            style={fixtureStyles.cancelAction} onPress={() => { setCancelled(false); setCancelling(division) }}>
            <View aria-hidden><Ban size={16} color={s.dangerText.color} /></View>
            <Text className="font-inter-500" style={[s.copy, s.dangerText]}>Cancelar categoría</Text>
          </Pressable>}
        </View>}
        {editable && <View style={fixtureStyles.action}>
          <View style={[s.row, { gap: 8 }]}>
            <View style={s.flex}><Copy small muted>{criterionLabel(division)} · {division.substitutesAllowed ? 'Admite suplentes' : 'Sin suplentes'}</Copy></View>
            <Pressable accessibilityRole="button" accessibilityLabel={'Editar ' + title}
              style={[fixtureStyles.categoryAction, { backgroundColor: '#fff5e7' }]} onPress={() => push(base + '/' + division.id + '/edit')}>
              <EventIcon name="menuEdit" />
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={'Cancelar categoría ' + title}
              accessibilityState={{ disabled: mustKeepDivision }} disabled={mustKeepDivision}
              style={[fixtureStyles.categoryAction, { backgroundColor: '#fdecec' }, mustKeepDivision && { opacity: 0.5 }]}
              onPress={() => { setCancelled(false); setCancelling(division) }}>
              <EventIcon name="divisionRemove" />
            </Pressable>
          </View>
          {mustKeepDivision && <Copy small muted>Volvé a borrador para cancelar la última categoría.</Copy>}
        </View>}
      </View>
    })}
    {history.length > 0 && <View style={s.gap}>
      <Text accessibilityRole="header" className="font-inter-600" style={d.muted}>Canceladas</Text>
      {history.map(division => <DivisionCard key={division.id} muted title={savedTitle(division)} maxPairs={division.maxPairs}
        type={criterionLabel(division)} substitutes={division.substitutesAllowed}
        footer={<View style={{ borderTopWidth: 1, borderTopColor: '#e7e7e8', paddingHorizontal: 16, paddingVertical: 12 }}>
          <Text className="font-inter-600" style={[d.label, { color: '#b51e15' }]}>Categoría cancelada</Text>
          <Text className="font-sans" style={d.hint}>Historial conservado. Las demás categorías no cambian.</Text>
        </View>} />)}
    </View>}
    {editable && divisions.data && <Button variant="secondary" style={[s.soft, atLimit && { backgroundColor: '#eef0c1' }]} className="disabled:opacity-100"
      disabled={atLimit} onPress={() => push(base + '/new')}
      leftIcon={<View style={atLimit && { opacity: 0.5 }}><EventIcon name="divisionAdd" /></View>}>
      <Text className="font-inter-500" style={[d.label, atLimit && { color: '#605e64' }]}>Agregar categoría</Text>
    </Button>}
    {atLimit && limit.data && <LimitBanner admin={admin} reason={limitReason(limit.data.limit ?? 0, limit.data.planCode, 'hub')} />}
    {cancelling && <CancelDivisionDialog clubId={clubId} eventId={event.id} division={cancelling} registrationClosed={registrationClosed}
      close={() => setCancelling(null)}
      done={() => { setCancelling(null); setCancelled(true); void refresh() }} />}
  </View>
}

const fixtureStyles = StyleSheet.create({
  card: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 15, gap: 12 },
  body: { flex: 1, gap: 8 },
  categoryAction: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  cancelAction: { minHeight: 44, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 8 },
  action: { paddingHorizontal: 15, paddingBottom: 15 },
  button: { height: 40, borderRadius: 8, backgroundColor: '#c9cf38' },
  sheetOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#00000073' },
  sheet: { borderTopLeftRadius: 16, borderTopRightRadius: 16, backgroundColor: '#fefefe' },
  sheetHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: '#dedede', marginBottom: 14 },
  confirmCancel: { backgroundColor: '#b51e15', flex: 1.35 },
  confirmCancelText: { color: '#fff', textAlign: 'center' },
})

function CancelDivisionDialog({ clubId, eventId, division, registrationClosed, close, done }: {
  clubId: string; eventId: string; division: Division; registrationClosed: boolean; close: () => void; done: () => void
}) {
  const pending = useRef(false)
  const cache = useQueryClient()
  const { user } = useAuth()
  const insets = useSafeAreaInsets()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const confirmed = division.confirmedPairCount
  const waitlisted = division.waitlistPairCount
  const countUnknown = confirmed == null || waitlisted == null
  const counts = [confirmed != null && confirmed > 0 && (confirmed === 1 ? '1 pareja confirmada' : confirmed + ' parejas confirmadas'),
    waitlisted != null && waitlisted > 0 && (waitlisted === 1 ? '1 pareja en espera' : waitlisted + ' parejas en espera')]
    .filter(Boolean).join(' y ')
  const title = savedTitle(division)
  async function cancel() {
    if (pending.current) return
    pending.current = true
    setBusy(true)
    setError(false)
    try {
      const result = await divisionApi.cancel(clubId, eventId, division.id)
      const key = divisionsKey(clubId, eventId)
      await cache.cancelQueries({ queryKey: key, exact: true })
      cache.setQueryData<Division[]>(key, list => list?.map(item => item.id === result.id ? result : item))
      void cache.invalidateQueries({ queryKey: publicTournamentKey })
      void cache.invalidateQueries({ queryKey: entriesKey(user?.userId, { clubId, eventId, divisionId: division.id }), exact: true })
      done()
    } catch {
      setError(true)
    } finally {
      pending.current = false
      setBusy(false)
    }
  }
  return <Modal visible transparent animationType="fade" onRequestClose={() => { if (!pending.current) close() }}>
    <View style={registrationClosed ? fixtureStyles.sheetOverlay : s.overlay}>
      <View style={registrationClosed ? [fixtureStyles.sheet, { paddingBottom: Math.max(insets.bottom, 12) }] : s.dialog} accessibilityViewIsModal>
      <View style={s.dialogHeader}>
        <View style={s.flex}>
          {registrationClosed && <View style={fixtureStyles.sheetHandle} />}
          <Text accessibilityRole="header" className="font-inter-600" style={s.sectionTitle}>
            {registrationClosed ? '¿Cancelar ' + title + '?' : '¿Cancelar esta categoría?'}
          </Text>
        </View>
        {!registrationClosed && <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" accessibilityState={{ disabled: busy }} disabled={busy} onPress={close}><EventIcon name="modalClose" /></Pressable>}
      </View>
      <View style={s.dialogContent}>
        {registrationClosed ? <>
          <Text className="font-sans" style={d.muted}>{countUnknown
            ? 'Se cancelarán todas las inscripciones activas de esta categoría.'
            : counts ? 'Se cancelarán las inscripciones de ' + counts + '.' : 'La categoría tiene 0 parejas inscriptas.'}</Text>
          <Text className="font-sans" style={d.muted}>La categoría quedará visible como cancelada.</Text>
          {(countUnknown || counts !== '') && <Text className="font-sans" style={d.muted}>Si hubo cobros, el club gestiona las devoluciones.</Text>}
        </> : <>
          <Text className="font-inter-600" style={s.strong}>{title}</Text>
          <Text className="font-sans" style={d.muted}>La categoría quedará visible en el historial del evento.</Text>
        </>}
        {busy && <Banner tone="loading" title="Cancelando categoría">Esperá a que termine la operación.</Banner>}
        {error && <Banner tone="error" title="No pudimos confirmar la cancelación">Actualizá el evento o volvé a intentar.</Banner>}
        <View style={[s.row, { gap: 12, paddingTop: 12 }]}>
          <Button variant="secondary" style={[s.soft, s.flex]} disabled={busy} onPress={close}>Volver</Button>
          <Button variant="secondary" style={[s.danger, s.flex, registrationClosed && fixtureStyles.confirmCancel]} className={busy ? 'disabled:opacity-100' : undefined} loading={busy}
            loadingLabel="Cancelando categoría" onPress={() => void cancel()}>
            <Text className="font-inter-500" style={registrationClosed ? fixtureStyles.confirmCancelText : s.dangerText}>
              {registrationClosed ? 'Confirmar cancelación' : 'Cancelar categoría'}
            </Text>
          </Button>
        </View>
      </View>
    </View></View>
  </Modal>
}

/**
 * Add or edit a category. Read-only access uses the category tabs.
 */
export function DivisionScreen({ clubId, event, divisionId, inactive }: {
  clubId: string; event: ClubEventDetail; divisionId: string | null; inactive: boolean
}) {
  const divisions = useDivisions(clubId, event.id)
  const division = divisionId ? divisions.data?.find(item => item.id === divisionId) : undefined
  const leave = () => replace(ROOT + '/' + event.id)
  if (divisionId && divisions.isSuccess && !division) {
    return <Shell title="Editar categoría" wizard back={leave}><Banner tone="error" title="No encontramos la categoría">Volvé al evento para ver sus categorías.</Banner></Shell>
  }
  if (divisionId && !division) {
    return <Shell title="Editar categoría" wizard back={leave}>
      {divisions.isPending && <Banner tone="loading" title="Cargando categoría">Estamos consultando la configuración del evento.</Banner>}
      {divisions.isError && <>
        <Banner tone="error" title="No pudimos cargar la categoría">Volvé a intentar para consultar y gestionar la categoría.</Banner>
        <Button variant="secondary" style={s.soft} onPress={() => void divisions.refetch()}>Reintentar</Button>
      </>}
    </Shell>
  }
  const readOnly = inactive || divisions.isError || !canEditEvent(event.status) || division?.status === 'CANCELLED'
  if (division && readOnly) return <DivisionFixture clubId={clubId} event={event}
    divisionId={division.id} initiallyUnscheduled={false} inactive={inactive} />
  if (!division && readOnly) return <Shell title="Agregar categoría" wizard back={leave}>
    <Banner tone="error" title="El evento ya no está en borrador">Volvé al evento para ver su estado.</Banner>
  </Shell>
  return <DivisionEditor key={division?.id ?? 'new'} clubId={clubId} event={event} division={division} leave={leave}
    activeCount={activeDivisions(divisions.data ?? []).length} />
}

function useBack(handler: () => void) {
  const ref = useRef(handler)
  ref.current = handler
  useEffect(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => { ref.current(); return true })
    return () => listener.remove()
  }, [])
}

function DivisionEditor({ clubId, event, division, leave, activeCount }: {
  clubId: string; event: ClubEventDetail; division?: Division; leave: () => void; activeCount: number
}) {
  const admin = useAdmin(clubId)
  const catalog = useCatalog()
  const limit = useDivisionLimit(clubId, event.id)
  const refresh = useRefreshEvent(clubId, event.id)
  const [selection, setSelection] = useState<Selection>(() => division ? toSelection([divisionWrite(division)]) : emptySelection())
  const [step, setStep] = useState<'config' | 'quota'>('config')
  const [touched, setTouched] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState<string | null>(null)
  const [overflow, setOverflow] = useState(false)
  const [rejected, setRejected] = useState<number | null>(null)
  const pending = useRef(false)
  const categories = catalog.data ?? []
  const editing = Boolean(division)
  const remaining = editing ? null : remainingQuota(limit.data, activeCount)
  const batchTooLarge = remaining !== null && selectionSize(selection) > remaining
  const reason = (left?: number) => limitReason(limit.data?.limit ?? 0, limit.data?.planCode ?? '', 'hub', left)
  const set = (next: Selection) => { setOverflow(false); setSelection(next) }

  function back() {
    if (pending.current) return
    if (step === 'quota') { setStep('config'); setFailed(null); return }
    leave()
  }
  useBack(back)

  async function save() {
    if (pending.current) return
    if (!validSelection(selection, categories)) { setTouched(true); return }
    pending.current = true
    setBusy(true)
    setFailed(null)
    setRejected(null)
    try {
      if (division) await divisionApi.update(clubId, event.id, division.id, toWrites(selection)[0])
      else await divisionApi.createBatch(clubId, event.id, toWrites(selection))
      await refresh()
      if (editing) savedNotice.add(event.id)
      leave()
    } catch (error) {
      const left = planLimitRemaining(error)
      if (left !== null) {
        setRejected(left)
        void limit.refetch()
      } else {
        const code = errorCode(error)
        setFailed(code === 'EVENT_NOT_DRAFT' || code === 'DIVISION_NOT_DRAFT'
          ? 'El evento ya no está en borrador. Volvé al evento para ver su estado.'
          : 'Conservamos los cambios. Volvé a intentar.')
      }
    } finally {
      pending.current = false
      setBusy(false)
    }
  }

  const title = editing ? 'Editar categoría' : 'Agregar categoría'
  if (step === 'config') {
    return <Shell title={title} wizard back={back}
      footer={<Button style={s.button} disabled={!catalog.isSuccess || !validCriterion(selection, categories) || batchTooLarge}
        onPress={() => setStep('quota')}>Continuar</Button>}>
      <Text className="font-sans" style={d.hint}>Evento en borrador · Configuración</Text>
      <Text accessibilityRole="header" className="font-inter-700" style={{ fontSize: 20, lineHeight: 28, color: '#120f18' }}>{title}</Text>
      {!catalog.isSuccess && <CatalogState pending={catalog.isPending} error={catalog.isError} retry={() => void catalog.refetch()} genderType={selection.genderType} />}
      {catalog.isSuccess && <>
        <Text className="font-inter-500" style={d.muted}>{editing ? 'Actualizá la configuración de esta categoría.' : 'Definí quiénes pueden competir.'}</Text>
        <CriterionFields selection={selection} set={set} catalog={categories} single={editing}
          canAdd={next => remaining === null || next <= remaining} onOverflow={() => setOverflow(true)} />
        {(overflow || batchTooLarge) && remaining !== null && <LimitBanner admin={admin} reason={reason(remaining)} />}
      </>}
    </Shell>
  }
  const invalid = !validMaxPairs(selection.maxPairsText) || selection.substitutesAllowed === null
  return <Shell title={title} wizard back={back}
    footer={<View style={{ gap: 8 }}>
      <Button variant="secondary" style={s.soft} disabled={busy} onPress={leave}>Volver sin guardar</Button>
      <Button style={s.button} className={busy ? 'disabled:opacity-100' : undefined} disabled={invalid} loading={busy}
        loadingLabel="Guardando categoría" onPress={() => void save()}>{editing ? 'Guardar cambios' : 'Guardar categoría'}</Button>
    </View>}>
    <Text className="font-sans" style={d.hint}>Evento en borrador</Text>
    <Text accessibilityRole="header" className="font-inter-700" style={{ fontSize: 20, lineHeight: 28, color: '#120f18' }}>
      {editing ? divisionTitle(toWrites(selection)[0], catalogNames(categories)) : 'Cupo de la categoría'}</Text>
    <Text className="font-inter-500" style={d.muted}>{selectionSummary(selection, categories)}</Text>
    {failed && <Banner tone="error" title="No pudimos guardar">{failed}</Banner>}
    {rejected !== null && <LimitBanner admin={admin} reason={reason(rejected)} />}
    <QuotaFields selection={selection} busy={busy} touched={touched || selection.maxPairsText !== ''} set={next => { setTouched(true); setSelection(next) }} />
  </Shell>
}
