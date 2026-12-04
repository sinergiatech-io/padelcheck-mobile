import { canEditEvent } from './event-model'
import { useEffect, useRef, useState } from 'react'
import { BackHandler, Modal, Pressable, StyleSheet, Text, View } from 'react-native'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/context/AuthContext'
import { Copy, EventIcon, ROOT, Shell, push, replace, s, useManualRefresh } from './EventShell'
import { divisionApi } from './division-api'
import { useDivisionEntries } from './club-pair-registration'
import { DivisionRegistration } from './DivisionRegistration'
import {
  activeDivisions, catalogNames, savedTitle, criterionLabel, divisionTitle, divisionWrite, emptySelection, errorCode, limitReason, planLimitRemaining,
  remainingQuota, savedCatalog, selectionSize, selectionSummary, toSelection, toWrites, validCriterion, validMaxPairs,
  validSelection, type Division, type Selection,
} from './division-model'
import { Banner, CardAction, CardActions, CatalogState, CriterionFields, DivisionCard, LimitBanner, QuotaFields, d } from './division-ui'
import { statusLabels, type ClubEventDetail } from './event-model'
import { categoryCount } from './hub-model'
import { categoryFixtureHint, categoryHint, categoryOccupancy } from './event-hub-actions'
import { detailKey, listKey, useEventDetail } from './use-club-events'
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
    {cancelled && <Banner tone="success" title="Categoría cancelada">Historial conservado. Las demás categorías no cambian.</Banner>}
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
      <Text className="font-inter-500" style={d.muted}>Todavía no hay categorías</Text>
      {editable && <Text className="font-sans" style={s.categoryHint}>Agregá una categoría para publicar el evento o abrir la inscripción.</Text>}
    </View>}
    {active.map(division => {
      const title = savedTitle(division)
      const fixture = division.status === 'IN_PROGRESS' || division.status === 'FINISHED'
      const target = base + '/' + division.id + (fixture ? '/matches' : '')
      const unscheduled = event.status === 'IN_PROGRESS' && event.schedulingMode === 'MANUAL'
        ? division.unscheduledMatchCount ?? 0 : 0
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
        {editable && <View style={fixtureStyles.action}>
          <Copy small muted>{criterionLabel(division)} · {division.substitutesAllowed ? 'Admite suplentes' : 'Sin suplentes'}</Copy>
          <CardActions>
            <CardAction label="Editar" aria={'Editar ' + title} onPress={() => push(base + '/' + division.id + '/edit')} />
            <CardAction label="Cancelar categoría" disabled={mustKeepDivision} aria={'Cancelar categoría ' + title} onPress={() => { setCancelled(false); setCancelling(division) }} />
            {mustKeepDivision && <Copy small muted>Volvé a borrador para cancelar la última categoría.</Copy>}
          </CardActions>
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
    {cancelling && <CancelDivisionDialog clubId={clubId} eventId={event.id} division={cancelling}
      close={() => setCancelling(null)}
      done={() => { setCancelling(null); setCancelled(true); void refresh() }} />}
  </View>
}

const fixtureStyles = StyleSheet.create({
  card: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 15, gap: 12 },
  body: { flex: 1, gap: 8 },
  action: { paddingHorizontal: 15, paddingBottom: 15 },
  button: { height: 40, borderRadius: 8, backgroundColor: '#c9cf38' },
})

function CancelDivisionDialog({ clubId, eventId, division, close, done }: {
  clubId: string; eventId: string; division: Division; close: () => void; done: () => void
}) {
  const pending = useRef(false)
  const cache = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  async function cancel() {
    if (pending.current) return
    pending.current = true
    setBusy(true)
    setError(false)
    try {
      const result = await divisionApi.cancel(clubId, eventId, division.id)
      cache.setQueryData<Division[]>(divisionsKey(clubId, eventId), list => list?.map(item => item.id === result.id ? result : item))
      done()
    } catch {
      setError(true)
    } finally {
      pending.current = false
      setBusy(false)
    }
  }
  return <Modal visible transparent animationType="fade" onRequestClose={() => { if (!pending.current) close() }}>
    <View style={s.overlay}><View style={s.dialog} accessibilityViewIsModal>
      <View style={s.dialogHeader}>
        <Text accessibilityRole="header" className="font-inter-600" style={s.sectionTitle}>¿Cancelar esta categoría?</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" accessibilityState={{ disabled: busy }} disabled={busy} onPress={close}><EventIcon name="modalClose" /></Pressable>
      </View>
      <View style={s.dialogContent}>
        <Text className="font-inter-600" style={s.strong}>{savedTitle(division)}</Text>
        <Text className="font-sans" style={d.muted}>Se conservará su historial y las demás categorías del evento no se modificarán.</Text>
        {busy && <Banner tone="loading" title="Cancelando categoría">Esperá a que termine la operación.</Banner>}
        {error && <Banner tone="error" title="No pudimos cancelar">La categoría sigue activa. Volvé a intentar.</Banner>}
        <View style={[s.row, { gap: 12, paddingTop: 12 }]}>
          <Button variant="secondary" style={[s.soft, s.flex]} disabled={busy} onPress={close}>Volver</Button>
          <Button variant="secondary" style={[s.danger, s.flex]} className={busy ? 'disabled:opacity-100' : undefined} loading={busy}
            loadingLabel="Cancelando categoría" onPress={() => void cancel()}>
            <Text className="font-inter-500" style={s.dangerText}>Cancelar categoría</Text>
          </Button>
        </View>
      </View>
    </View></View>
  </Modal>
}

/**
 * Hub add / edit / view of one category. DRAFT: configuration (KAN-77 3090:33678) then quota and
 * substitutes (3088:33060). Outside DRAFT the quota screen is read-only (3094:33750).
 */
export function DivisionScreen({ clubId, event, divisionId, inactive, mode }: {
  clubId: string; event: ClubEventDetail; divisionId: string | null; inactive: boolean; mode: 'new' | 'edit' | 'view'
}) {
  const divisions = useDivisions(clubId, event.id)
  const division = divisionId ? divisions.data?.find(item => item.id === divisionId) : undefined
  const leave = () => replace(ROOT + '/' + event.id)
  if (divisionId && divisions.isSuccess && !division) {
    return <Shell title="Consultar categoría" wizard back={leave}><Banner tone="error" title="No encontramos la categoría">Volvé al evento para ver sus categorías.</Banner></Shell>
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
  const readOnly = inactive || !canEditEvent(event.status) || division?.status === 'CANCELLED' || mode === 'view'
  if (division && readOnly) return <DivisionView key={clubId + '/' + event.id + '/' + division.id}
    clubId={clubId} event={event} division={division} inactive={inactive} divisions={divisions} leave={leave} />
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

function DivisionView({ clubId, event, division, inactive, divisions, leave }: {
  clubId: string; event: ClubEventDetail; division: Division; inactive: boolean; divisions: ReturnType<typeof useDivisions>; leave: () => void
}) {
  const selection = toSelection([divisionWrite(division)])
  const admin = useAdmin(clubId)
  const readOnlyEntries = inactive || ['CANCELLED', 'FINISHED', 'IN_PROGRESS'].includes(event.status) || division.status === 'CANCELLED'
  const showRegistration = readOnlyEntries || event.status === 'INSCRIPTION_OPEN' || event.status === 'INSCRIPTION_CLOSED'
  const scope = { clubId, eventId: event.id, divisionId: division.id }
  const entries = useDivisionEntries(scope, showRegistration)
  const detail = useEventDetail(clubId, event.id)
  const refresh = useManualRefresh(() => Promise.all([
    detail.refetch({ cancelRefetch: false }),
    divisions.refetch({ cancelRefetch: false }),
    entries.refetch({ cancelRefetch: false }),
  ]))
  useBack(leave)
  return <Shell title="Consultar categoría" wizard back={leave} refresh={showRegistration ? refresh : undefined}
    footer={<Button style={s.button} onPress={leave}>Volver al evento</Button>}>
    {(detail.isRefetchError || divisions.isRefetchError) && <Banner tone="error" title="No pudimos actualizar el estado de la inscripción">
      <Button variant="secondary" style={s.soft} onPress={refresh.onRefresh}>Reintentar</Button>
    </Banner>}
    <Text className="font-sans" style={d.hint}>{division.status === 'CANCELLED' ? 'Categoría cancelada' : statusLabels[event.status]}</Text>
    <Text accessibilityRole="header" className="font-inter-700" style={{ fontSize: 20, lineHeight: 28, color: '#120f18' }}>{savedTitle(division)}</Text>
    <Text className="font-inter-500" style={d.muted}>{selectionSummary(selection, savedCatalog(division))}</Text>
    {showRegistration && <DivisionRegistration key={clubId + '/' + event.id + '/' + division.id}
      scope={scope}
      divisionTitle={savedTitle(division)}
      maxPairs={division.maxPairs} substitutesAllowed={division.substitutesAllowed}
      entries={entries}
      readOnly={readOnlyEntries} open={event.status === 'INSCRIPTION_OPEN' && division.status === 'INSCRIPTION_OPEN'} admin={admin} />}
    <QuotaFields selection={selection} set={() => undefined} touched={false} fixed />
  </Shell>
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
        <Text className="font-inter-500" style={d.muted}>{editing ? 'Actualizá la configuración de esta división.' : 'Definí quiénes pueden competir.'}</Text>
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
        loadingLabel="Guardando división" onPress={() => void save()}>{editing ? 'Guardar cambios' : 'Guardar división'}</Button>
    </View>}>
    <Text className="font-sans" style={d.hint}>Evento en borrador</Text>
    <Text accessibilityRole="header" className="font-inter-700" style={{ fontSize: 20, lineHeight: 28, color: '#120f18' }}>
      {editing ? divisionTitle(toWrites(selection)[0], catalogNames(categories)) : 'Cupo de la división'}</Text>
    <Text className="font-inter-500" style={d.muted}>{selectionSummary(selection, categories)}</Text>
    {failed && <Banner tone="error" title="No pudimos guardar">{failed}</Banner>}
    {rejected !== null && <LimitBanner admin={admin} reason={reason(rejected)} />}
    <QuotaFields selection={selection} busy={busy} touched={touched || selection.maxPairsText !== ''} set={next => { setTouched(true); setSelection(next) }} />
  </Shell>
}
