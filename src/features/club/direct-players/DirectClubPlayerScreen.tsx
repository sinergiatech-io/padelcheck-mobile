import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Redirect, router, useLocalSearchParams, usePreventRemove } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { SvgUri } from 'react-native-svg'
import { Button } from '@/components/ui/button'
import { FigmaSearchField } from '@/components/ui/figma-search-field'
import { RefreshableScrollView } from '@/components/ui/refreshable-scroll-view'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useAuth } from '@/context/AuthContext'
import { SessionUnverified } from '@/features/auth/SessionUnverified'
import { useRefreshControl } from '@/hooks/use-refresh-control'
import { StartupReady } from '@/features/startup/StartupReady'
import { ClubBottomNav } from '../category-policy/ClubBottomNav'
import { invitationGenders } from '../events/club-player-invitation'
import { useCatalog } from '../events/use-divisions'
import { candidateCategory, fullName, useDirectClubPlayer } from './use-direct-club-player'

const body = 'font-inter-400 text-[14px] leading-[20px] text-dark-900'
const caption = 'font-inter-400 text-[12px] leading-[16px] text-[#605e64]'
const label = 'font-inter-600 text-[14px] leading-[20px] text-dark-900'
const field = 'h-[56px] rounded-[8px] border border-[#969598] bg-[#fefefe] px-[16px]'
const content = { flexGrow: 1, padding: 16, gap: 16 }
const backIcon = Image.resolveAssetSource(require('@/assets/direct-club-player/back.svg'))?.uri ?? null
const searchIcon = Image.resolveAssetSource(require('@/assets/direct-club-player/search.svg'))?.uri ?? null
const searchNotice = Image.resolveAssetSource(require('@/assets/direct-club-player/search-notice.svg'))?.uri ?? null
const draftNotice = Image.resolveAssetSource(require('@/assets/direct-club-player/draft-notice.svg'))?.uri ?? null
const linkNotice = Image.resolveAssetSource(require('@/assets/direct-club-player/link-notice.svg'))?.uri ?? null
const personIcon = Image.resolveAssetSource(require('@/assets/direct-club-player/person.svg'))?.uri ?? null

export function DirectClubPlayerScreen() {
  const { destination, phase, user } = useAuth()
  const { origin } = useLocalSearchParams<{ origin?: string }>()
  if (phase === 'checking') return null
  if (phase === 'unverified') return <SessionUnverified />
  if (phase !== 'ready' || !user) return <Redirect href="/login" />
  if (destination?.kind !== 'club') return <Redirect href="/events" />
  if (!origin || !router.canGoBack()) return <Redirect href="/club/players" />
  const clubId = destination.clubId
  const role = user.accessContexts?.find(item => item.activity === 'CLUB' && item.clubId === clubId)?.role
  if (role !== 'CLUB_ADMIN') return <Redirect href="/club/players" />
  return <StartupReady><DirectPlayer key={`${user.userId}:${clubId}`} clubId={clubId} accountId={user.userId} origin={origin} /></StartupReady>
}

function DirectPlayer({ accountId, clubId, origin }: { accountId: string; clubId: string; origin: string }) {
  const [returning, setReturning] = useState(false)
  const catalog = useCatalog()
  const insets = useSafeAreaInsets()
  const flow = useDirectClubPlayer(accountId, clubId, origin, () => setReturning(true))
  const running = useRef(false)
  const refresh = useRefreshControl(async () => { await flow.search.refetch({ cancelRefetch: false }) })
  usePreventRemove(flow.saving, () => undefined)
  useEffect(() => {
    if (returning && !flow.saving) router.back()
  }, [returning, flow.saving])

  async function refreshSearch() {
    if (running.current || flow.search.isFetching || !flow.showSearch || flow.denied) return
    running.current = true
    try { await refresh.onRefresh() } finally { running.current = false }
  }

  const title = { search: 'Agregar jugador', create: 'Crear jugador', link: 'Vincular jugador' }[flow.view]
  const submitLabel = flow.view === 'create' ? 'Crear jugador' : 'Vincular al club'

  return <SafeAreaView edges={['top', 'left', 'right']} className="flex-1 bg-dark-900">
    <StatusBar style="light" />
    <View className="h-[56px] flex-row items-center gap-[8px] px-[16px]">
      <Pressable className="size-[32px] items-center justify-center" accessibilityRole="button" accessibilityLabel="Volver" disabled={flow.saving} onPress={flow.back}>
        <SvgUri uri={backIcon} width={24} height={24} />
      </Pressable>
      <Text accessibilityRole="header" className="font-inter-700 text-[20px] leading-[28px] text-white">{title}</Text>
    </View>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 bg-[#fefefe]">
      {flow.denied ? <View className="flex-1 p-[16px]"><Text accessibilityRole="alert" className={body}>No tenés permiso para agregar jugadores a este club.</Text></View>
      : flow.view === 'search' ? <RefreshableScrollView contentContainerStyle={content} alwaysBounceVertical
        refreshing={refresh.refreshing} onRefresh={refreshSearch} keyboardShouldPersistTaps="handled">
        <Text className={caption}>Buscá un perfil global por nombre o email.</Text>
        <FigmaSearchField className={field} value={flow.query} onChangeText={flow.setQuery} maxLength={254} autoCorrect={false}
          leadingIcon={<SvgUri uri={searchIcon} width={24} height={24} />}
          autoCapitalize="none" placeholder="Buscar por nombre o email" accessibilityLabel="Buscar por nombre o email" />
        {flow.query.trim().length < 2 && <Notice icon={searchNotice} title="Buscá antes de crear">Encontrá un perfil existente para vincularlo. También podés crear uno nuevo.</Notice>}
        {flow.pending && <Text accessibilityLiveRegion="polite" className={body}>Buscando jugadores…</Text>}
        {flow.showSearch && flow.search.isError && <View className="gap-[8px]">
          <Text accessibilityRole="alert" className={body}>No pudimos cargar jugadores.</Text>
          <Button variant="secondary" onPress={() => {
            if (flow.search.isFetchNextPageError) void flow.search.fetchNextPage({ cancelRefetch: false })
            else void refreshSearch()
          }}>Reintentar</Button>
        </View>}
        {flow.showSearch && flow.search.isSuccess && !flow.candidates.length && <Notice title="Sin resultados">
          Probá con otro nombre o email, o creá un jugador nuevo.
        </Notice>}
        {flow.candidates.map(player => <Pressable key={player.playerId} accessibilityRole="button" onPress={() => flow.select(player)}
          className="gap-1 rounded-[8px] border border-divider p-3">
          <Text className={label}>{fullName(player)}</Text>
          <Text className={caption}>{[player.email, candidateCategory(player)].filter(Boolean).join(' · ')}</Text>
        </Pressable>)}
        {flow.showSearch && flow.search.hasNextPage && !flow.search.isError && <Button variant="secondary" loading={flow.search.isFetchingNextPage}
          onPress={() => void flow.search.fetchNextPage({ cancelRefetch: false })}>Ver más jugadores</Button>}
      </RefreshableScrollView> : <ScrollView key={flow.view} contentContainerStyle={content} keyboardShouldPersistTaps="handled">
        {flow.view === 'create' ? <>
          <Text className={caption}>Nuevo jugador para tu club</Text>
          {([
            ['firstName', 'Nombre', 'Ingresá su nombre'],
            ['lastName', 'Apellido', 'Ingresá su apellido'],
            ['email', 'Email', 'nombre@ejemplo.com'],
          ] as const).map(([key, name, placeholder]) =>
            <Field key={key} title={name} error={flow.errors[key]}>
              <TextInput className={`${field} ${body}`} editable={!flow.saving} value={flow.draft[key]} onChangeText={value => flow.update(key, value)}
                placeholder={placeholder} placeholderTextColor="#605e64" accessibilityLabel={`${name}, obligatorio`}
                autoComplete={key === 'email' ? 'email' : key === 'firstName' ? 'given-name' : 'family-name'}
                autoCapitalize={key === 'email' ? 'none' : 'words'} keyboardType={key === 'email' ? 'email-address' : 'default'}
                maxLength={key === 'email' ? 254 : 100} />
            </Field>)}
          <Field title="Sexo / rama" error={flow.errors.gender}>
            <Select value={flow.draft.gender} onValueChange={value => flow.update('gender', value === 'MALE' ? 'MALE' : value === 'FEMALE' ? 'FEMALE' : '')}>
              <SelectTrigger className={field} disabled={flow.saving} accessibilityLabel="Sexo / rama, obligatorio">
                <SelectValue placeholder="Seleccionar" label={invitationGenders.find(option => option.value === flow.draft.gender)?.label} />
              </SelectTrigger>
              <SelectContent>{invitationGenders.map(option => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field title="Categoría base inicial" error={flow.errors.categoryId}>
            <Select value={flow.draft.categoryId} onValueChange={value => flow.update('categoryId', value)}>
              <SelectTrigger className={field} disabled={flow.saving || !catalog.data} accessibilityLabel="Categoría base inicial, obligatoria">
                <SelectValue placeholder={catalog.isPending ? 'Cargando categorías…' : 'Seleccionar'}
                  label={catalog.data?.find(category => category.id === flow.draft.categoryId)?.name} />
              </SelectTrigger>
              <SelectContent>{catalog.data?.map(category => <SelectItem key={category.id} value={category.id}>{category.name}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          {catalog.isError && <Button variant="secondary" onPress={() => void catalog.refetch()}>Reintentar carga de categorías</Button>}
          <Notice icon={draftNotice} title="Acceso pendiente de activación">El jugador quedará disponible para el club. Recibirá una invitación para activar su acceso.</Notice>
        </> : flow.candidate && <>
          <Text className={caption}>Agregar a tu club · Perfil global</Text>
          <Notice icon={linkNotice} title={flow.alreadyLinked ? 'Este jugador ya está vinculado a tu club.' : 'Vincular este jugador al club'}>
            {flow.alreadyLinked ? 'Podés encontrarlo en el listado de jugadores.' : 'Solo agregaremos el vínculo a tu club. Su identidad, categoría global y acceso se conservan.'}
          </Notice>
          <View className="min-h-[56px] flex-row items-center gap-[8px] rounded-[8px] border border-primary-500 bg-[#f8f8e9] p-2">
            <View className="size-[40px] items-center justify-center rounded-full bg-[#eef0c1]"><SvgUri uri={personIcon} width={19.9832} height={19.9832} /></View>
            <Text className={`${label} flex-1`}>{fullName(flow.candidate)}</Text>
          </View>
          <View><Text className={caption}>{flow.candidate.email}</Text><Text className={caption}>{candidateCategory(flow.candidate)}</Text></View>
        </>}
        {!!flow.error && <Text accessibilityRole="alert" className={`${body} rounded-[8px] bg-[#fdecec] p-3`}>{flow.error}</Text>}
      </ScrollView>}
      <View className="gap-[8px] p-[16px] pb-[24px]">
        {!flow.denied && (flow.view === 'search'
          ? <Button className="h-[48px] rounded-[8px]" onPress={flow.startCreate}>Crear nuevo jugador</Button>
          : flow.alreadyLinked ? <Button className="h-[48px] rounded-[8px]" onPress={flow.locate}>Ver en el listado</Button>
            : <Button className="h-[48px] rounded-[8px]" loading={flow.saving} onPress={() => void flow.save()}>{flow.error ? 'Reintentar' : submitLabel}</Button>)}
        <Button variant="ghost" className="h-[48px] rounded-[8px] bg-[#e7e7e8]" disabled={flow.saving} onPress={flow.cancel}>Cancelar</Button>
      </View>
    </KeyboardAvoidingView>
    <ClubBottomNav selectedLabel="Jugadores" bottomInset={insets.bottom} busy={flow.saving} onPlayers={flow.cancel}
      onDashboard={() => router.replace('/dashboard')} onClub={() => router.replace('/club/settings')} />
  </SafeAreaView>
}

function Notice({ title, children, icon }: { title: string; children: string; icon?: string | null }) {
  return <View className="flex-row items-center gap-[16px] rounded-[8px] border border-[#bbd2ff] bg-[#eaf2fd] p-3">
    {!!icon && <View className="ml-0.5"><SvgUri uri={icon} width={20} height={20} /></View>}
    <View className="flex-1 gap-0.5"><Text className={label}>{title}</Text><Text className={caption}>{children}</Text></View>
  </View>
}

function Field({ title, error, children }: { title: string; error?: string; children: ReactNode }) {
  return <View className="gap-[8px]">
    <Text className={body}>{title} <Text className="text-error">*</Text></Text>
    {children}
    {!!error && <Text accessibilityRole="alert" className="font-inter-400 text-[12px] leading-[16px] text-error">{error}</Text>}
  </View>
}
