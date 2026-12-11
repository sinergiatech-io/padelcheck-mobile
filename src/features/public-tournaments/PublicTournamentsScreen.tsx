import { Skeleton } from '@/components/ui/skeleton'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, router, useLocalSearchParams } from 'expo-router'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowBackIcon } from '@/components/icons/NavigationIcons'
import { SearchFieldIcon } from '@/components/icons/SearchFieldIcon'
import { ArrowForwardIcon, LocationOnIcon } from '@/components/icons/TournamentCardIcons'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { RefreshableScrollView } from '@/components/ui/refreshable-scroll-view'
import { useRefreshControl } from '@/hooks/use-refresh-control'
import { statusLabels } from '@/features/club/events/event-model'
import { useAuth } from '@/context/AuthContext'
import { StartupReady } from '@/features/startup/StartupReady'
import { RegistrationLocationFields } from '@/features/auth/RegistrationLocationFields'
import { nativePosition } from '@/features/auth/native-location'
import { useRegistrationLocation } from '@/features/auth/use-registration-location'
import { type ResolvedLocation } from '@/features/auth/registration-location'
import { detectionMessage } from '@/features/events/hooks/use-zone-draft'
import { CATEGORY_TAB_LABELS } from '@/features/events/category-routes'
import { CategoryTabIcon } from '@/features/events/components/CategoryTabIcons'
import { RegistrationPlayerCell } from '@/features/events/components/RegistrationList'
import { EventCard } from '@/features/events/components/EventCard'
import { CategoryMatchesTab } from '@/features/events/components/CategoryMatchesTab'
import { CategoryQualifierTab } from '@/features/events/components/CategoryQualifierTab'
import { CategoryBracketsTab } from '@/features/events/components/CategoryBracketsTab'
import { useCategoryMatches } from '@/features/events/api/category-matches.api'
import { useCategoryQualifier } from '@/features/events/api/category-qualifier.api'
import { playerName, usePublicDiscovery, usePublicTournament, type PublicDivision, type PublicTournament } from './api'
import { registrationWindowLabel, tournamentCard, profileTournamentGroups, venueName, zoneKey, competitionTabs, type CompetitionTab } from './display'

const panel = 'rounded-2xl border border-[#e7e7e8] bg-white p-4'
const heading = 'font-inter-700 text-xl leading-7 text-[#120f18]'
const caption = 'font-sans text-sm text-[#605e64]'

function Screen({ title, subtitle, back, refresh, children }: {
  title: string; subtitle?: string; back: () => void; refresh: () => Promise<void>; children: ReactNode
}) {
  const insets = useSafeAreaInsets()
  const { refreshing, onRefresh } = useRefreshControl(refresh)
  return <StartupReady><View className="flex-1 bg-[#f6f6f6]">
    <View style={{ paddingTop: insets.top }} className="bg-[#120f18]">
      <View className="min-h-14 flex-row items-center gap-1 px-4">
        <Pressable accessibilityRole="button" accessibilityLabel="Volver" className="size-11 items-center justify-center" onPress={back}><ArrowBackIcon /></Pressable>
        <Text accessibilityRole="header" className="flex-1 font-inter-700 text-xl leading-7 text-white">{title}</Text>
      </View>
      {subtitle && <Text accessibilityRole="header" className="px-4 pb-8 pt-3 font-inter-700 text-xl text-white">{subtitle}</Text>}
    </View>
    <RefreshableScrollView className="flex-1" contentContainerClassName="flex-grow gap-4 px-4 pt-4"
      contentContainerStyle={{ paddingBottom: insets.bottom + 24 }} keyboardShouldPersistTaps="handled"
      alwaysBounceVertical refreshing={refreshing} onRefresh={onRefresh}>{children}</RefreshableScrollView>
  </View></StartupReady>
}

function Message({ children, retry }: { children: string; retry?: () => void }) {
  return <View className={panel} accessibilityLiveRegion="polite">
    <Text className={caption}>{children}</Text>
    {retry && <Button variant="ghost" onPress={retry}>Reintentar</Button>}
  </View>
}

function TournamentCards({ rows }: { rows: PublicTournament[] }) {
  return <View className="gap-4">{rows.map(event =>
    <EventCard key={event.id} event={tournamentCard(event)} href={{ pathname: '/tournaments/[eventId]', params: { eventId: event.id } }} />
  )}</View>
}

export function ClubTournamentGroups({ rows }: { rows: PublicTournament[] }) {
  return <View className="gap-4">{profileTournamentGroups(rows).map(group =>
    <View className="gap-3" key={group.status}>
      <Text className="font-sans text-xs text-[#605e64]">{statusLabels[group.status]}</Text>
      <TournamentCards rows={group.rows} />
    </View>
  )}</View>
}

export function PublicEventsScreen() {
  const cache = useQueryClient()
  const [storedZone, setStoredZone] = useState(() => cache.getQueryData<ResolvedLocation>(zoneKey))
  const [choosing, choose] = useState(false)
  const [initialZone] = useState(storedZone)
  const { model, state } = useRegistrationLocation(nativePosition, true, initialZone)
  const zone = storedZone ?? (!choosing ? state.selection ?? undefined : undefined)
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState(search)
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search), 250)
    return () => clearTimeout(timer)
  }, [search])
  const { active, rows, global, searching } = usePublicDiscovery(zone, query)

  useEffect(() => {
    if (!choosing && !storedZone && state.selection) {
      cache.setQueryData(zoneKey, state.selection)
      setStoredZone(state.selection)
    }
  }, [cache, choosing, state.selection, storedZone])

  function cancelZone() {
    void model.preset(storedZone ?? null)
    choose(false)
  }

  function saveZone() {
    if (!state.selection) return
    cache.setQueryData(zoneKey, state.selection)
    setStoredZone(state.selection)
    choose(false)
  }

  if (choosing) return <Screen title="Elegir zona" back={cancelZone} refresh={async () => {
    await Promise.all([model.loadProvinces(), state.province && model.loadLocalities()])
  }}>
    <Button variant="ghost" onPress={() => void model.detect(true)} disabled={state.mode === 'detecting'}>Detectar mi ubicación</Button>
    {state.problem && <Message>{detectionMessage(state.problem)}</Message>}
    <RegistrationLocationFields model={model} state={state} disabled={false} wizard />
    <Button onPress={saveZone} disabled={!state.selection || state.mode === 'detecting'}>Aplicar zona</Button>
  </Screen>

  return <Screen title="Eventos" back={() => router.dismissTo('/login')} refresh={async () => {
    if (searching || zone) await active.refetch({ cancelRefetch: false })
  }}>
    <Pressable accessibilityRole="button" onPress={() => choose(true)}
      className="min-h-[53px] flex-row items-center gap-2 border-b border-[#e7e7e8] bg-white px-4">
      <LocationOnIcon size={18} color="#b4ba2f" />
      <Text className="flex-1 font-inter-600 text-sm text-[#120f18]">{zone ? [...new Set([zone.localityName, zone.provinceName])].join(', ') : 'Elegí tu zona'}</Text>
      <ArrowForwardIcon size={18} color="#605e64" />
    </Pressable>
    <View className="relative">
      <View pointerEvents="none" className="absolute left-4 top-3 z-10"><SearchFieldIcon size={24} color="#605E64" /></View>
      <Input className="h-12 rounded-2xl border-[#b6b5b7] bg-white pl-12 pr-12" accessibilityLabel="Buscar torneo o club"
        placeholder="Buscar torneo o club" maxLength={100} value={search} onChangeText={setSearch} />
      {!!search && <Pressable accessibilityRole="button" accessibilityLabel="Limpiar búsqueda"
        className="absolute right-0 top-0 size-12 items-center justify-center" onPress={() => setSearch('')}><Text className="text-xl">×</Text></Pressable>}
    </View>
    <Text accessibilityRole="header" className={heading}>{search.trim() ? 'Resultados de búsqueda' : 'Torneos en tu zona'}</Text>
    {search.trim() !== query.trim() || (active.isPending && (searching || zone || state.mode === 'detecting')) ? (
      <Skeleton accessibilityLabel="Cargando torneos" className="gap-4"><View className="h-64 rounded-2xl bg-[#e7e7e8]" /><View className="h-64 rounded-2xl bg-[#e7e7e8]" /></Skeleton>
    ) : !searching && !zone ? (
      <View className={panel}><Text className={caption}>Elegí una zona para ver los torneos cercanos.</Text>
        <Button variant="ghost" onPress={() => choose(true)}>Elegir zona</Button></View>
    ) : <>
      {active.isError && <Message retry={() => void active.refetch()}>No pudimos cargar los torneos.</Message>}
      {rows?.length ? <TournamentCards rows={rows} /> : active.isSuccess && <Message>
        {searching ? 'No encontramos torneos con ese nombre.' : 'Aún no hay torneos en esta zona.'}
      </Message>}
      {searching && global.hasNextPage && <Button variant="secondary" loading={global.isFetchingNextPage} onPress={() => void global.fetchNextPage()}>Ver más torneos</Button>}
    </>}
  </Screen>
}

function Division({ eventId, division, competition }: { eventId: string; division: PublicDivision; competition: boolean }) {
  const [tab, setTab] = useState<CompetitionTab>(competition ? 'partidos' : 'inscripciones')
  const matches = useCategoryMatches(eventId, division.id, competition && tab === 'partidos', undefined, true)
  const qualifier = useCategoryQualifier(eventId, division.id, competition && tab === 'clasificatoria', true)
  const bracket = useCategoryMatches(eventId, division.id, competition && tab === 'cuadros', 'ELIMINATION', true)
  return <View className="gap-3">
    <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-4 -mt-4 border-b border-[#b6b5b7] bg-white">
      {(competition ? competitionTabs : ['inscripciones'] as const).map(key => <Pressable key={key} accessibilityRole="tab" accessibilityState={{ selected: tab === key }}
        className={'h-[57px] flex-row items-center gap-2 px-2 ' + (tab === key ? 'border-b border-primary-600 bg-[#fafaeb]' : '')}
        onPress={() => setTab(key)}>
        <CategoryTabIcon tab={key} size={20} color={tab === key ? '#919526' : '#605e64'} />
        <Text className="font-inter-500 text-sm">{CATEGORY_TAB_LABELS[key]}</Text>
      </Pressable>)}
    </ScrollView>
    {tab === 'inscripciones' && <>
      <Text accessibilityRole="header" className={heading}>Parejas inscriptas</Text>
      {division.pairs?.length ? <View className={panel}>
        {division.pairs.map((pair, index) => <View key={pair.id}
          className={index > 0 ? 'gap-3 border-t border-[#e7e7e8] py-4' : 'gap-3 pb-4'}>
          <Text className="font-inter-700 text-lg text-[#646707]">#{index + 1}</Text>
          <View className="flex-row gap-3">
            <RegistrationPlayerCell player={{ name: playerName(pair.player1), location: '' }} wrapName />
            <RegistrationPlayerCell player={{ name: playerName(pair.player2), location: '' }} wrapName />
          </View>
        </View>)}
      </View> : <Message>Aún no hay parejas inscriptas.</Message>}
    </>}
    {tab === 'partidos' && <CategoryMatchesTab query={matches} published guest detailError={null} refreshing={matches.isRefetching} onRetry={() => void matches.refetch()} />}
    {tab === 'clasificatoria' && <CategoryQualifierTab query={qualifier} published guest detailError={null} onRetry={() => void qualifier.refetch()} />}
    {tab === 'cuadros' && <CategoryBracketsTab query={bracket} published guest detailError={null} onRetry={() => void bracket.refetch()} />}
  </View>
}

export function PublicTournamentScreen() {
  const { eventId = '', divisionId } = useLocalSearchParams<{ eventId: string; divisionId?: string }>()
  return <Tournament key={eventId + '/' + divisionId} eventId={eventId} divisionId={divisionId} />
}

function Tournament({ eventId, divisionId }: { eventId: string; divisionId?: string }) {
  const { chooseContext, destination, logout, phase, user } = useAuth()
  const [enrollmentError, setEnrollmentError] = useState(false)
  const cache = useQueryClient()
  const { query, missing } = usePublicTournament(eventId)
  const event = missing || query.isError ? undefined : query.data
  const division = event && event.status !== 'CANCELLED' ? event.divisions.find(item => item.id === divisionId) : undefined
  const back = () => router.canGoBack() ? router.back() : router.replace(divisionId ? { pathname: '/tournaments/[eventId]', params: { eventId } } : '/tournaments')

  async function requestEnrollment(enrollment: `/events/${string}/categories/${string}/enroll`, title: string) {
    setEnrollmentError(false)
    const player = user?.accessContexts?.find(context => context.activity === 'PLAYER' && context.playerId)
    if (destination?.kind === 'player' || (player && chooseContext('PLAYER:' + player.playerId))) {
      router.push(enrollment)
      return
    }
    if (phase === 'ready' && !await logout()) {
      setEnrollmentError(true)
      return
    }
    router.push({ pathname: '/login', params: { returnUrl: enrollment, tournament: title } })
  }

  return <Screen title={event?.title ?? 'Torneo'} subtitle={division?.name} back={back} refresh={async () => {
    if (!missing) await Promise.all([
      query.refetch({ cancelRefetch: false }),
      cache.refetchQueries({ queryKey: ['player-category-matches', 'public', eventId], type: 'active' }),
      ...(divisionId ? [cache.refetchQueries({ queryKey: ['player-category-qualifier', eventId, divisionId, 'public'], type: 'active' })] : []),
    ])
  }}>
    {enrollmentError && <Message>No pudimos cambiar de cuenta. Volvé a intentar.</Message>}
    {missing ? <Message>Este torneo no está disponible.</Message>
      : query.isError ? <Message retry={() => void query.refetch()}>No pudimos cargar el torneo.</Message>
        : !event ? <Message>Cargando torneo…</Message>
          : event.status === 'CANCELLED' ? <Message>Este torneo fue cancelado.</Message> : divisionId ? (division && event.status !== 'PUBLISHED' ?
            <Division eventId={eventId} division={division} competition={event.status === 'IN_PROGRESS' || event.status === 'FINISHED'} /> :
            <Message>Esta categoría no está disponible.</Message>) : <>
            <EventCard detail event={tournamentCard(event, event.entryFee)} />
            {event.venues.map(venue => <Text key={venue.id} className={caption}>{venueName(venue)}</Text>)}
            {event.playCalendarStatus === 'INCOMPLETE' && <Message>Horarios a confirmar</Message>}
            {event.registrationWindow && <Text className={caption}>{registrationWindowLabel(event.registrationWindow)}</Text>}
            <Link href={{ pathname: '/clubs/[clubId]/public', params: { clubId: event.club.id } }} asChild>
              <Button variant="ghost">Ver perfil del club</Button>
            </Link>
            <Text accessibilityRole="header" className={heading}>Categorías</Text>
            {event.divisions.map(division => {
              const enrollment = `/events/${event.id}/categories/${division.id}/enroll` as const
              return <View key={division.id} className={panel + ' gap-3'}>
                {event.status === 'PUBLISHED' ? <Text className="font-inter-600 text-base">{division.name}</Text> :
                  <Pressable accessibilityRole="button" className="min-h-11 flex-row items-center justify-between gap-2"
                    onPress={() => router.push({ pathname: '/tournaments/[eventId]/divisions/[divisionId]', params: { eventId, divisionId: division.id } })}>
                    <View className="flex-1 gap-1"><Text className="font-inter-600 text-base">{division.name}</Text>
                      <Text className={caption}>{division.pairs?.length ?? 0} parejas inscriptas</Text></View>
                    <ArrowForwardIcon size={20} color="#605e64" />
                  </Pressable>}
                {event.registrationOpen && division.registrationOpen && event.club.status === 'ACTIVE' &&
                  <Button className="h-10 rounded-lg" disabled={phase === 'checking'} onPress={() => void requestEnrollment(enrollment, event.title)}>
                    {phase === 'ready' && destination?.kind !== 'player' && !user?.accessContexts?.some(context => context.activity === 'PLAYER')
                      ? 'Cerrar sesión e ingresar como jugador' : 'Inscribirme'}
                  </Button>}
              </View>
            })}
          </>}
  </Screen>
}
