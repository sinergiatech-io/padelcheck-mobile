import { Pressable, ScrollView, Text, View } from 'react-native'
import { matchAccessDenied, type useCategoryMatches } from '../api/category-matches.api'
import { accessError, isEventUnavailable } from '../api/events.api'
import { BRACKET_CARD_INSET, BRACKET_CARD_WIDTH, BRACKET_COLUMN_WIDTH, BRACKET_NEXT_ROUND_INSET } from './bracket-layout.constants'
import { BracketConnector } from './BracketConnector'
import { BracketMatchCard } from './BracketMatchCard'
import { computeBracketLayout } from './compute-bracket-layout'

export function CategoryBracketsTab({ query, published, detailError, onRetry, guest }: {
  query: ReturnType<typeof useCategoryMatches>
  published: boolean
  detailError: unknown
  onRetry: () => void
  guest?: boolean
}) {
  const error = published ? query.error ?? detailError : detailError
  const denied = matchAccessDenied(error) || isEventUnavailable(detailError)
  const { rounds, height } = computeBracketLayout(published && !denied ? query.data ?? [] : [])
  const loading = published && query.isPending && !error
  const message = accessError(error) ?? (denied ? 'El cuadro no está disponible.'
    : error ? 'No pudimos actualizar el cuadro.'
    : loading ? 'Cargando cuadro…'
    : 'El cuadro todavía no está disponible.')

  return (
    <View className="gap-2">
      {(Boolean(error) || !rounds.length) && (
        <View accessibilityLiveRegion="polite" className="gap-2 rounded-2xl border border-[#e7e7e8] bg-surface p-4">
          <Text className="font-sans text-body-sm text-[#605e64]">{message}</Text>
          {Boolean(error) && !denied && (
            <Pressable accessibilityRole="button" hitSlop={8} disabled={query.isFetching} onPress={onRetry}>
              <Text className="font-inter-600 text-body-sm text-dark-900 underline">Reintentar</Text>
            </Pressable>
          )}
        </View>
      )}
      {rounds.length > 0 && (
        <ScrollView horizontal directionalLockEnabled nestedScrollEnabled accessibilityLabel="Rondas del cuadro eliminatorio" className="-mx-4 flex-grow-0">
          <View className="flex-row bg-surface">
            {rounds.map((round, index) => (
              <View key={round.number} className={index % 2 === 0 ? 'bg-[#f8f8e9]' : undefined} style={{ width: BRACKET_COLUMN_WIDTH }}>
                <View className="h-[76px] items-center justify-center">
                  <Text accessibilityRole="header" className="font-inter-600 text-body text-[#8f9328]">{round.name}</Text>
                </View>
                <View style={{ height }}>
                  {round.matches.map(({ match, top }) => (
                    <View key={match.id} style={{ position: 'absolute', left: roundInset(index), top }}>
                      <BracketMatchCard match={match} guest={guest} />
                    </View>
                  ))}
                </View>
              </View>
            ))}
            <View pointerEvents="none" className="absolute left-0 top-[76px]">
              {rounds.map((round, index) => round.connectors.length > 0 && (
                <BracketConnector key={round.number} paths={round.connectors} height={height}
                  left={index * BRACKET_COLUMN_WIDTH + roundInset(index) + BRACKET_CARD_WIDTH}
                  width={BRACKET_COLUMN_WIDTH - BRACKET_CARD_WIDTH + BRACKET_NEXT_ROUND_INSET - roundInset(index)} />
              ))}
            </View>
          </View>
        </ScrollView>
      )}
    </View>
  )
}

function roundInset(index: number) {
  return index === 0 ? BRACKET_CARD_INSET : BRACKET_NEXT_ROUND_INSET
}
