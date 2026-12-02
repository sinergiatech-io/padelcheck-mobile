import { Pressable, Text, View } from 'react-native'
import { TrophyOutlineIcon } from '@/components/icons/TrophyIcon'
import { matchAccessDenied } from '../api/category-matches.api'
import type { QualifierZone, useCategoryQualifier } from '../api/category-qualifier.api'
import { accessError } from '../api/events.api'
import { QualifierMatchCard } from '@/features/events/components/QualifierMatchCard'
import { QualifierStandingsTable } from '@/features/events/components/QualifierStandingsTable'

export function QualifierZoneSection({ zone, guest }: { zone: QualifierZone; guest?: boolean }) {
  return (
    <View className="gap-2">
      <View className="overflow-hidden rounded-2xl border border-[#e7e7e8] bg-surface">
        <View className="min-h-12 flex-row items-center gap-3 border-b border-[#e5e5e5] bg-[#f9fafb] px-4 py-3">
          <TrophyOutlineIcon size={20} color="#C9CF38" />
          <Text accessibilityRole="header" className="font-inter-600 text-body-sm text-dark-900">
            Zona {zone.zoneNumber <= 26 ? String.fromCharCode(64 + zone.zoneNumber) : zone.zoneNumber}
          </Text>
        </View>
        <QualifierStandingsTable rows={zone.standings} />
      </View>
      {zone.matches.map((match) => (
        <QualifierMatchCard key={match.id} match={match} guest={guest} />
      ))}
    </View>
  )
}

export function CategoryQualifierTab({ query, published, detailError, onRetry, guest }: {
  query: ReturnType<typeof useCategoryQualifier>
  published: boolean
  detailError: unknown
  onRetry: () => void
  guest?: boolean
}) {
  const error = matchAccessDenied(detailError) ? detailError : (published ? query.error : null) ?? detailError
  const denied = matchAccessDenied(error)
  const zones = published && !denied ? query.data ?? [] : []
  const loading = published && query.isPending && !error
  const message = accessError(error) ?? (denied ? 'La clasificatoria no está disponible.'
    : error ? 'No pudimos actualizar la clasificatoria.'
    : loading ? 'Cargando clasificatoria…'
    : 'La clasificatoria todavía no está disponible.')

  return (
    <View className="gap-2">
      {(Boolean(error) || zones.length === 0) && (
        <View accessibilityLiveRegion="polite" className="gap-2 rounded-2xl border border-[#e7e7e8] bg-surface p-4">
          <Text className="font-sans text-body-sm text-[#605e64]">{message}</Text>
          {Boolean(error) && !denied && (
            <Pressable accessibilityRole="button" hitSlop={8} disabled={query.isFetching} onPress={onRetry}>
              <Text className="font-inter-600 text-body-sm text-dark-900 underline">Reintentar</Text>
            </Pressable>
          )}
        </View>
      )}
      {zones.map((zone) => (
        <QualifierZoneSection key={zone.id} zone={zone} guest={guest} />
      ))}
    </View>
  )
}
