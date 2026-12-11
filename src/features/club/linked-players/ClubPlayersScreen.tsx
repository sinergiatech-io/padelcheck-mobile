import { Skeleton } from '@/components/ui/skeleton'
import { useEffect, useId, useRef, type ComponentRef } from 'react'
import { Redirect, router } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { Image, Pressable, ScrollView, Text, TextInput, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native'
import { SvgUri } from 'react-native-svg'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button } from '@/components/ui/button'
import { RefreshableScrollView } from '@/components/ui/refreshable-scroll-view'
import { useAuth } from '@/context/AuthContext'
import { SessionUnverified } from '@/features/auth/SessionUnverified'
import { useRefreshControl } from '@/hooks/use-refresh-control'
import { StartupReady } from '@/features/startup/StartupReady'
import { ClubBottomNav } from '../category-policy/ClubBottomNav'
import { playerCategory, useLinkedPlayers } from './use-linked-players'

const caption = 'font-inter-400 text-[12px] leading-[16px] text-[#605e64]'
const body = 'font-inter-400 text-[14px] leading-[20px] text-[#605e64]'
const label = 'font-inter-600 text-[14px] leading-[20px] text-dark-900'
const addIcon = Image.resolveAssetSource(require('@/assets/club-linked-players/add.svg'))?.uri ?? null
const arrowIcon = Image.resolveAssetSource(require('@/assets/club-linked-players/arrow.svg'))?.uri ?? null
const searchIcon = Image.resolveAssetSource(require('@/assets/club-linked-players/search.svg'))?.uri ?? null
const trophyIcon = Image.resolveAssetSource(require('@/assets/club-linked-players/trophy.svg'))?.uri ?? null
const loadingIcon = Image.resolveAssetSource(require('@/assets/club-linked-players/loading.svg'))?.uri ?? null
const errorIcon = Image.resolveAssetSource(require('@/assets/club-linked-players/error.svg'))?.uri ?? null
const clearIcon = Image.resolveAssetSource(require('@/assets/club-linked-players/clear.svg'))?.uri ?? null
const emptyIcon = Image.resolveAssetSource(require('@/assets/club-linked-players/empty.svg'))?.uri ?? null

export function ClubPlayersScreen() {
  const { phase, destination, user } = useAuth()
  if (phase === 'checking') return null
  if (phase === 'unverified') return <SessionUnverified />
  if (phase !== 'ready' || !user) return <Redirect href="/login" />
  if (destination?.kind !== 'club') return <Redirect href="/events" />
  const clubId = destination.clubId
  const membership = user.accessContexts?.find(item => item.activity === 'CLUB' && item.clubId === clubId)
  const canRead = membership?.permissions?.includes('MANAGE_PLAYERS') ?? true
  return <StartupReady>
    <ClubPlayers key={`${user.userId}:${clubId}`} clubId={clubId} accountId={user.userId} canRead={canRead}
      canAdd={canRead && membership?.role === 'CLUB_ADMIN'} initials={`${user.firstName?.[0] ?? ''}${user.lastName?.[0] ?? ''}`} />
  </StartupReady>
}

function ClubPlayers({ accountId, clubId, canRead, canAdd, initials }: {
  accountId: string
  clubId: string
  canRead: boolean
  canAdd: boolean
  initials: string
}) {
  const entry = useId()
  const insets = useSafeAreaInsets()
  const flow = useLinkedPlayers(accountId, clubId, entry, canRead)
  const refresh = useRefreshControl(flow.refresh)
  const refreshing = useRef(false)
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null)
  const input = useRef<ComponentRef<typeof TextInput>>(null)
  const { addition, applyAddition } = flow

  useEffect(() => {
    if (addition) applyAddition(addition)
  }, [addition, applyAddition])
  useEffect(() => {
    if (flow.loaded || flow.position.offset === 0) {
      scroller.current?.scrollTo({ y: flow.position.offset, animated: false })
    }
  }, [flow.loaded, flow.position])

  async function refreshList() {
    if (refreshing.current || flow.denied) return
    refreshing.current = true
    try { await refresh.onRefresh() } finally { refreshing.current = false }
  }

  function onScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent
    flow.offset.current = contentOffset.y
    if (contentSize.height - contentOffset.y - layoutMeasurement.height < 160) flow.loadMore()
  }

  const button = <Button className="h-[48px] rounded-[8px]" leftIcon={<SvgUri uri={addIcon} width={24} height={24} />}
    onPress={() => router.push({ pathname: '/club/players/add', params: { origin: entry } })}>
    Agregar jugador
  </Button>
  const emptyClub = flow.loaded && !flow.name && !flow.rows.length
  const showFooter = canAdd && !flow.denied && (flow.rows.length > 0 || (flow.pending && !flow.initialError) || (flow.initialError && !!flow.name))

  return <SafeAreaView edges={['top', 'left', 'right']} className="flex-1 bg-dark-900">
    <StatusBar style="light" />
    <View className="h-[44px] flex-row items-center justify-between px-[16px]">
      <Text accessibilityRole="header" className="font-inter-700 text-[20px] leading-[28px] text-white">Jugadores</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Mi cuenta" onPress={() => router.push({ pathname: '/auth-continue', params: { account: '1' } })}
        className="size-[44px] items-center justify-center">
        <View className="size-[32px] items-center justify-center rounded-full bg-primary-500"><Text className="font-inter-500 text-[12px] leading-[16px] text-dark-900">{initials}</Text></View>
      </Pressable>
    </View>
    <RefreshableScrollView ref={scroller} refreshing={refresh.refreshing} onRefresh={refreshList}
      className="flex-1 bg-[#f4f4f4]" contentContainerStyle={{ flexGrow: 1, padding: 16, gap: 16, justifyContent: emptyClub ? 'center' : 'flex-start' }}
      scrollEventThrottle={32} onScroll={onScroll} keyboardShouldPersistTaps="handled" alwaysBounceVertical>
      {flow.denied ? <Notice title="Acceso restringido" details="No tenés permiso para consultar los jugadores de este club." style="restricted" /> : <>
        {!emptyClub && <View className="h-[56px] flex-row items-center gap-[10px] rounded-[8px] border border-[#929195] bg-[#fefefe] pl-[16px] pr-1">
          <SvgUri uri={searchIcon} width={24} height={24} />
          <TextInput ref={input} className="h-full min-w-0 flex-1 p-0 font-inter-500 text-[14px] leading-[20px] text-dark-900"
            placeholder="Buscar por nombre" accessibilityLabel="Buscar por nombre" placeholderTextColor="#605e64"
            value={flow.query} onChangeText={flow.edit} autoCorrect={false} maxLength={201} />
          {!!flow.query && <Pressable accessibilityRole="button" accessibilityLabel="Limpiar búsqueda"
            onPress={() => { flow.edit(''); input.current?.focus() }} className="size-[44px] items-center justify-center">
            <SvgUri uri={clearIcon} width={24} height={24} />
          </Pressable>}
        </View>}
        {flow.notice && <View accessibilityLiveRegion="polite" className="gap-[8px] rounded-[8px] bg-[#f8f8e9] p-3">
          <Text className={label}>{flow.notice.message}</Text>
          {flow.previous && <Pressable accessibilityRole="button" onPress={flow.restorePrevious}><Text className={`${label} underline`}>Volver a mi consulta anterior</Text></Pressable>}
        </View>}
        {flow.pending && !flow.initialError && <>
          <Notice title={flow.name ? `Buscando «${flow.name}»` : 'Cargando jugadores'} style="loading"
            details={flow.name ? 'Consultamos todos los jugadores vinculados al club.' : 'Estamos preparando el listado de tu club.'} />
          <Skeleton accessible={false} className="gap-[12px]">
            {[1, 2, 3].map(n => <View key={n} className="h-[120px] rounded-xl bg-[#e7e7e8]" />)}
          </Skeleton>
        </>}
        {flow.initialError && !flow.refreshError && <>
          <Text className={`${label} mb-6`}>{flow.name ? 'Búsqueda sin completar' : 'Jugadores del club'}</Text>
          <Notice title={flow.name ? 'No pudimos completar la búsqueda' : 'No pudimos cargar los jugadores'}
            details={flow.name ? `Conservamos «${flow.name}». Reintentá o tocá la X para limpiar.` : 'Intentá nuevamente para consultar el listado.'} style="error" />
          <Button className="h-[48px] rounded-[8px]" onPress={flow.retry}>Reintentar</Button>
        </>}
        {emptyClub && <>
          <Empty title="Todavía no hay jugadores vinculados a tu club" icon={emptyIcon}
            details={canAdd ? 'Agregá un jugador para tenerlo disponible en futuras inscripciones.' : undefined} />
          {canAdd && <View className="mt-2">{button}</View>}
        </>}
        {flow.loaded && !!flow.name && !flow.rows.length && <>
          <Text className={`${label} mb-6`}>0 coincidencias</Text>
          <Empty title="No encontramos jugadores con ese nombre" icon={searchIcon} details="Probá con otro nombre o tocá la X para limpiar la búsqueda." />
        </>}
        {flow.refreshError && <Retry text="No pudimos actualizar los jugadores." onRetry={refreshList} />}
        {flow.rows.length > 0 && <>
          <View className="gap-1">
            <Text className={label}>{flow.count} {flow.name
              ? flow.count === 1 ? 'coincidencia' : 'coincidencias'
              : flow.count === 1 ? 'jugador vinculado' : 'jugadores vinculados'}</Text>
            <Text className={caption}>Ordenados por nombre · A–Z</Text>
          </View>
          <View className="mt-1 gap-[12px]">
            {flow.rows.map(player => <Pressable accessibilityRole="link" key={player.playerId}
              onPress={() => router.push({ pathname: '/club/players/[playerId]', params: { playerId: player.playerId, fromClubPlayers: '1' } })}
              className="flex-row items-center gap-[12px] rounded-[16px] border border-divider bg-[#fefefe] p-[16px]">
              <View className="min-w-0 flex-1">
                <View className="flex-row items-start gap-[12px]">
                  <View accessible={false} className="size-[48px] items-center justify-center rounded-full bg-[#edefbd]">
                    <Text className={label}>{player.firstName.charAt(0)}{player.lastName.charAt(0)}</Text>
                  </View>
                  <View className="min-w-0 flex-1 items-start gap-[8px]">
                    <View className="w-full flex-row flex-wrap items-center gap-[8px]">
                      <Text className="min-w-0 flex-1 font-inter-600 text-[18px] leading-[24px] leading-6 text-dark-900">{player.firstName} {player.lastName}</Text>
                      {player.observed && <Text className="rounded-full bg-[#fbf2e3] px-2 py-1 font-inter-500 text-[12px] leading-[16px] text-[#624000]">Observado</Text>}
                    </View>
                    <Text className="rounded-full bg-[#f8f8e9] px-2 py-1 font-inter-500 text-[12px] leading-[16px] text-dark-900">{playerCategory(player)}</Text>
                  </View>
                </View>
                <View className="mt-[12px] flex-row items-center gap-[8px]">
                  <SvgUri uri={trophyIcon} width={24} height={24} />
                  <Text className="font-inter-500 text-[14px] leading-[20px] text-[#605e64]">{player.tournamentsPlayed} {player.tournamentsPlayed === 1 ? 'torneo' : 'torneos'} en este club</Text>
                </View>
                {player.tournamentsPlayed === 0 && <Text className={`${caption} mt-1 pl-[32px]`}>Sin participaciones en este club.</Text>}
              </View>
              <SvgUri uri={arrowIcon} width={20} height={20} />
            </Pressable>)}
          </View>
          {flow.loadingMore && <Text accessibilityLiveRegion="polite" className={`${body} text-center`}>Cargando más jugadores…</Text>}
          {flow.incrementalError && <Retry text="No pudimos cargar más jugadores." onRetry={() => flow.loadMore(true)} />}
          {!flow.hasMore && <Text className={`${caption} text-center`}>No hay más resultados.</Text>}
        </>}
      </>}
    </RefreshableScrollView>
    {showFooter && <View className="border-t border-divider bg-[#fefefe] p-[16px] pb-[23px]">{button}</View>}
    <ClubBottomNav selectedLabel="Jugadores" bottomInset={insets.bottom} onPlayers={() => undefined}
      onDashboard={() => router.replace('/dashboard')} onClub={() => router.replace('/club/settings')} />
  </SafeAreaView>
}

function Notice({ title, details, style }: { title: string; details: string; style: 'loading' | 'error' | 'restricted' }) {
  const colors = { loading: 'border-[#bbd2ff] bg-[#eaf2fd]', error: 'border-[#ffbebe] bg-[#fdecec]', restricted: 'border-divider bg-[#f6f6f6]' }
  return <View accessibilityLiveRegion="polite" className={`min-h-[62px] flex-row items-center gap-[12px] rounded-[8px] border px-3 py-1 ${colors[style]}`}>
    <SvgUri uri={style === 'loading' ? loadingIcon : errorIcon} width={20} height={20} />
    <View className="flex-1">
      <Text accessibilityRole={style === 'loading' ? undefined : 'alert'} className={label}>{title}</Text>
      <Text className={caption}>{details}</Text>
    </View>
  </View>
}

function Empty({ title, details, icon }: { title: string; details?: string; icon: string | null }) {
  return <View accessibilityLiveRegion="polite" className="min-h-[90px] items-center justify-center gap-1 rounded-[16px] border border-divider bg-[#fefefe] px-[16px] py-1">
    <SvgUri uri={icon} width={24} height={24} />
    <Text className="text-center font-inter-500 text-[14px] leading-[20px] text-[#605e64]">{title}</Text>
    {!!details && <Text className="text-center font-inter-400 text-[12px] leading-[16px] text-[#77767a]">{details}</Text>}
  </View>
}

function Retry({ text, onRetry }: { text: string; onRetry: () => void }) {
  return <View className="gap-[8px] rounded-[8px] border border-divider bg-white p-3">
    <Text accessibilityRole="alert" className={body}>{text} Intentá nuevamente.</Text>
    <Button variant="secondary" onPress={onRetry}>Reintentar</Button>
  </View>
}
