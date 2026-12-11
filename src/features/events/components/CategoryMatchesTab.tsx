import { Skeleton } from '@/components/ui/skeleton'
import { Image, Pressable, Text, View } from 'react-native'
import { SvgUri } from 'react-native-svg'
import { accessError } from '../api/events.api'
import { matchAccessDenied, type useCategoryMatches } from '../api/category-matches.api'
import { categoryMatchCards } from '../category-matches'

const icons = {
  calendar: require('@/assets/category-matches/calendar.svg'),
  cancel: require('@/assets/category-matches/cancel.svg'),
  clock: require('@/assets/category-matches/clock.svg'),
  pin: require('@/assets/category-matches/pin.svg'),
}

type Match = ReturnType<typeof categoryMatchCards>[number]

function MatchIcon({ name }: { name: keyof typeof icons }) {
  return <SvgUri uri={Image.resolveAssetSource(icons[name])?.uri ?? null} />
}

function MatchDetail({ icon, label }: { icon: 'calendar' | 'clock' | 'pin'; label: string }) {
  return (
    <View className="min-w-0 flex-row items-center gap-2">
      <MatchIcon name={icon} />
      <Text className="shrink font-inter-500 text-sm leading-5 text-[#605e64]">{label}</Text>
    </View>
  )
}

function MatchCard({ match, guest }: { match: Match; guest: boolean }) {
  return (
    <View className="overflow-hidden rounded-2xl border border-[#e7e7e8] bg-surface">
      <View className="min-h-[46px] flex-row flex-wrap items-center justify-between gap-x-2 py-2 pl-[22px] pr-3" style={{ backgroundColor: match.phaseColor }}>
        <Text className="font-inter-600 text-sm leading-5 text-[#413f46]">{match.phase}</Text>
        {match.stage && <Text className="font-inter-500 text-sm leading-5 text-[#413f46]">{match.stage}</Text>}
      </View>
      <View className="min-h-[92px] gap-2.5 border-y border-[#e7e7e8] px-3 py-2.5">
        {match.rows.map(row => (
          <View key={row.side} className="flex-row items-start justify-between gap-2">
            <Text className={`shrink font-inter-600 text-sm leading-5 ${row.winner ? 'text-[#8f9328]' : 'text-[#605e64]'}`}>{row.label}</Text>
            <View className="flex-row gap-1">
              {row.cells.map(({ value, won }, index) => (
                <Text key={index} className={`min-w-[29px] overflow-hidden rounded px-1 text-center font-inter-600 text-sm leading-5 ${won ? 'bg-[#fafaeb] text-[#8f9328]' : 'bg-[#f7f7f7] text-[#605e64]'}`}>{value ?? '–'}</Text>
              ))}
            </View>
          </View>
        ))}
      </View>
      <View className="gap-2 px-2.5 py-2">
        <View className="flex-row flex-wrap items-center justify-between gap-x-2 gap-y-1">
          {match.schedule ? (
            <View className="flex-row flex-wrap gap-x-4 gap-y-1">
              <MatchDetail icon="calendar" label={match.schedule.date} />
              <MatchDetail icon="clock" label={match.schedule.time} />
            </View>
          ) : <MatchDetail icon="calendar" label={guest ? 'Horario a confirmar' : 'A confirmar por el club'} />}
          <View className="rounded-[8px] px-2 py-1" style={{ backgroundColor: match.status.color }}>
            <Text className="font-sans text-xs leading-4 text-[#120f18]">{match.status.label}</Text>
          </View>
        </View>
        {match.location ? <MatchDetail icon="pin" label={match.location} /> : null}
      </View>
    </View>
  )
}

export function CategoryMatchesTab({ query, published, detailError, refreshing, onRetry, guest = false }: {
  query: ReturnType<typeof useCategoryMatches>
  published: boolean
  detailError: unknown
  refreshing: boolean
  onRetry: () => void
  guest?: boolean
}) {
  const error = published ? query.error : detailError
  const denied = matchAccessDenied(error)
  const matches = published && !denied ? query.data : undefined
  const cards = matches ? categoryMatchCards(matches) : []
  if (published && query.isPending && !error) {
    return (
      <Skeleton accessible accessibilityLabel="Cargando partidos" className="gap-3">
        <View className="mb-[-6px] h-5 w-[123px] rounded bg-[#e8e8e8]" />
        {[0, 1, 2].map(index => <View key={index} className="h-[120px] rounded-xl bg-[#e8e8e8]" />)}
      </Skeleton>
    )
  }
  const permission = accessError(error)
  return (
    <View className="gap-1.5">
      {(error || !cards.length) && (
        <View accessibilityLiveRegion="polite" className={`items-center gap-0.5 rounded-2xl border border-[#dfdfdf] bg-surface px-3 py-1 ${cards.length ? '' : 'mt-8'}`}>
          <MatchIcon name="cancel" />
          <Text className="text-center font-inter-500 text-sm leading-5 text-[#605e64]">
            {permission ?? (error ? 'No pudimos cargar los partidos' : published ? 'No hay partidos en esta categoría' : 'Programando partidos')}
          </Text>
          {!denied && Boolean(error) && (
            <Pressable accessibilityRole="button" accessibilityLabel="Reintentar carga de partidos" hitSlop={8} disabled={refreshing} onPress={onRetry}>
              <Text className="font-sans text-xs leading-4 text-[#605e64] underline">Revisá tu conexión e intentá de nuevo</Text>
            </Pressable>
          )}
          {!error && !published && <Text className="font-sans text-xs leading-4 text-[#8e8c91]">En breve los partidos serán publicados</Text>}
        </View>
      )}
      {cards.length > 0 && (
        <>
          <Text accessibilityRole="header" className="font-inter-600 text-sm leading-5 text-[#605e64]">{guest ? 'Partidos' : 'Partidos de la categoría'}</Text>
          <View className="gap-4">{cards.map(match => <MatchCard key={match.id} match={match} guest={guest} />)}</View>
        </>
      )}
    </View>
  )
}
