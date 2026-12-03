import { Text, View } from 'react-native'
import { Button } from '@/components/ui/button'
import { Banner } from '@/features/club/events/division-ui'
import { axisLabel, groupPlayerRankings, usePlayerRankings, useRankingCategories } from './ranking-api'
import { RankingEmpty } from './ranking-ui'

export function PlayerRanking({ playerId }: { playerId: string }) {
  const ranking = usePlayerRankings(playerId)
  const needsCategories = Boolean(ranking.data?.some(row => row.categoryId !== null))
  const categories = useRankingCategories()
  const groups = groupPlayerRankings(ranking.data ?? [])

  return <View className="gap-3">
    <Text accessibilityRole="header" className="font-inter-600 text-lg leading-6">Ranking por club</Text>
    {ranking.isError || (needsCategories && categories.isError) ? <View className="gap-2">
      <Banner tone="error" title="No pudimos cargar el ranking" />
      <Button variant="secondary" onPress={() => {
        if (ranking.isError) void ranking.refetch()
        if (categories.isError) void categories.refetch()
      }}>Reintentar</Button>
    </View>
      : ranking.isPending || (needsCategories && categories.isPending)
        ? <Text accessibilityLiveRegion="polite" className="font-sans text-sm text-[#605e64]">Cargando ranking…</Text>
        : !groups.length ? <RankingEmpty>Todavía no hay puntos de ranking</RankingEmpty>
          : groups.map(([key, group]) => <View key={key} className="gap-2 rounded-xl bg-[#e7e7e8] p-4">
            <Text accessibilityRole="header" className="font-inter-600 text-base leading-6">{group.clubName} · {group.year}</Text>
            {group.rows.map(row => <Text key={row.gender + ':' + row.categoryId} className="font-inter-500 text-sm leading-5">
              {axisLabel(row, categories.data ?? [])} · Puesto {row.position} · {row.points} {row.points === 1 ? 'punto' : 'puntos'}
            </Text>)}
          </View>)}
  </View>
}
