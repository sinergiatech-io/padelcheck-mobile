import { useState } from 'react'
import { Text, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { RefreshableScrollView } from '@/components/ui/refreshable-scroll-view'
import { useRefreshControl } from '@/hooks/use-refresh-control'
import { useAuth } from '@/context/AuthContext'
import { PlayerBottomNav } from '@/features/club/category-policy/ClubBottomNav'
import { Banner } from '@/features/club/events/division-ui'
import { absoluteMedia, framing } from '@/features/club/profile/club-profile-model'
import { FramedImage } from '@/features/club/profile/FramedImage'
import { StartupReady } from '@/features/startup/StartupReady'
import { API_BASE } from '@/lib/constants'
import { RankingEmpty, RankingHeader, RankingLoading, RankingShell } from './ranking-ui'
import { OPEN, genders, rankingYears, useLeaderboard, useRankingCategories, useRankingClub, type RankingGender } from './ranking-api'

function Filter({ label, value, options, weight, onChange }: {
  label: string
  value: string
  options: { value: string; label: string }[]
  weight: number
  onChange: (value: string) => void
}) {
  const name = options.find(option => option.value === value)?.label
  return <View className="min-w-0 gap-2" style={{ flex: weight }}>
    <Text className="font-inter-500 text-sm">{label}</Text>
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger accessibilityRole="button" accessibilityLabel={name ? label + ', ' + name : label}
        className="h-14 gap-1 rounded-lg border-[#929195] px-2">
        <SelectValue label={name} placeholder="…" className="flex-1 font-inter-500" />
      </SelectTrigger>
      <SelectContent>
        {options.map(option => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
      </SelectContent>
    </Select>
  </View>
}

export function RankingScreen() {
  const { clubId = '', fromClub } = useLocalSearchParams<{ clubId: string; fromClub?: string }>()
  const { user, destination } = useAuth()
  const insets = useSafeAreaInsets()
  const playerNav = Boolean(user && destination?.kind === 'player')
  const years = rankingYears()
  const [year, setYear] = useState(years[0])
  const [gender, setGender] = useState<RankingGender>('MALE')
  const [selected, setSelected] = useState<string>()
  const club = useRankingClub(clubId)
  const categories = useRankingCategories()
  const category = selected ?? categories.data?.[0]?.id ?? (categories.isSuccess ? OPEN : '')
  const ranking = useLeaderboard(clubId, year, gender, category)
  const rows = ranking.data?.pages.flat().filter(row => row.points > 0) ?? []
  const failed = club.isError || categories.isError || (ranking.isError && !ranking.isFetchNextPageError)
  const loading = club.isPending || categories.isPending || ranking.isPending
  const logo = absoluteMedia(club.data?.logoUrl, API_BASE)
  const { refreshing, onRefresh } = useRefreshControl(async () => {
    await Promise.all([club.refetch(), categories.refetch(), ...(category ? [ranking.refetch()] : [])])
  })

  function back() {
    if (fromClub === '1' && router.canGoBack()) router.back()
    else router.replace({ pathname: '/clubs/[clubId]/public', params: { clubId } })
  }

  return <StartupReady>
    <RankingShell>
      <RankingHeader title="Ranking del club" onBack={back} />
      <RefreshableScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 16 + (playerNav ? 0 : insets.bottom) }}
        refreshing={refreshing} onRefresh={onRefresh}>
        {club.data && <View className="min-h-16 flex-row items-center gap-4">
          {logo && <FramedImage uri={logo} framingValue={framing(club.data.logoFraming)} mode="contain"
            style={{ width: 64, height: 64, borderRadius: 12, backgroundColor: '#120f18' }} />}
          <Text accessibilityRole="header" className="flex-1 font-inter-600 text-lg">{club.data.name}</Text>
        </View>}
        <View className="flex-row gap-2">
          <Filter label="Año" value={String(year)} weight={94} onChange={value => setYear(Number(value))}
            options={years.map(value => ({ value: String(value), label: String(value) }))} />
          <Filter label="Sexo" value={gender} weight={156} onChange={value => setGender(value as RankingGender)}
            options={Object.entries(genders).map(([value, label]) => ({ value, label }))} />
          <Filter label="Categoría" value={category} weight={104} onChange={setSelected}
            options={[...(categories.data ?? []).map(item => ({ value: item.id, label: item.name })), { value: OPEN, label: 'OPEN' }]} />
        </View>
        {failed ? <View className="mt-6 gap-4">
          <Banner tone="error" title="No pudimos cargar el ranking" />
          <Button className="h-11 rounded-[8px]" onPress={onRefresh}>Reintentar</Button>
        </View>
          : loading ? <View className="mt-6"><RankingLoading>Cargando ranking...</RankingLoading></View>
            : !rows.length ? <View className="mt-6"><RankingEmpty>Todavía no hay jugadores con puntos en este ranking</RankingEmpty></View>
              : <View className="rounded-lg bg-[#fbf3e5] px-3 pb-1 pt-3">
                <View className="mb-3 flex-row items-center justify-between">
                  <Text accessibilityRole="header" className="font-inter-600 text-lg">Clasificación</Text>
                  <Text className="font-sans text-xs text-[#605e64]">Puntos</Text>
                </View>
                {rows.map((row, index) => <View key={row.playerId} accessible
                  accessibilityLabel={'Puesto ' + row.position + ', ' + row.firstName + ' ' + row.lastName + ', ' + row.points + ' puntos'}
                  className={'min-h-10 flex-row items-center gap-2 py-1 ' + (index ? 'border-t border-[#e7e7e8]' : '')}>
                  <Text className={'w-8 rounded py-0.5 text-center font-inter-500 text-sm text-[#605e64] ' + (row.position === 1 ? 'bg-[#eef0c1]' : '')}>{row.position}</Text>
                  <Text className="flex-1 font-inter-600 text-sm leading-5">{row.firstName} {row.lastName}</Text>
                  <Text className="font-inter-600 text-sm">{row.points}</Text>
                </View>)}
                {ranking.isFetchNextPageError && <Banner tone="error" title="No pudimos cargar más posiciones" />}
                {ranking.hasNextPage && <Button variant="ghost" className="h-11"
                  loading={ranking.isFetchingNextPage} loadingLabel="Cargando…" onPress={() => void ranking.fetchNextPage()}>
                  {ranking.isFetchNextPageError ? 'Reintentar' : 'Ver más posiciones'}
                </Button>}
              </View>}
      </RefreshableScrollView>
      {playerNav && <PlayerBottomNav bottomInset={insets.bottom} activeLabel="Eventos" />}
    </RankingShell>
  </StartupReady>
}
