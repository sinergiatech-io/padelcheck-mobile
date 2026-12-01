import { Redirect, useLocalSearchParams } from 'expo-router'
import { Text, View } from 'react-native'
import { canOpenEventEnrollment, useDiscoveredEvent } from '@/features/events/api/events.api'
import { CATEGORY_TAB_LABELS, eventCategoryTabPath, findEventCategory, isCategoryTab } from '@/features/events/category-routes'
import { EnrollmentModalAutoOpen } from '@/features/events/components/EnrollmentModalAutoOpen'

export default function EventCategoryTabScreen() {
  const { eventId, categoryId, tab } = useLocalSearchParams<{ eventId: string; categoryId: string; tab: string }>()
  const { data: event } = useDiscoveredEvent(eventId)
  const category = findEventCategory(event, categoryId)

  if (!eventId || !event || !category || !tab) return null
  if (!isCategoryTab(tab)) return <Redirect href={eventCategoryTabPath(eventId, categoryId, 'inscripciones')} />
  if (tab === 'inscripciones') return <EnrollmentModalAutoOpen allowed={canOpenEventEnrollment(event, category)} />
  if (tab === 'partidos' || tab === 'clasificatoria') return null

  return (
    <View className="gap-2 rounded-2xl border border-divider bg-surface p-4">
      <Text className="font-inter-600 text-base text-dark-900">{CATEGORY_TAB_LABELS[tab]} · {category.name}</Text>
      <Text className="font-sans text-body-sm text-dark-700">{category.playerCount} {category.playerCount === 1 ? 'jugador confirmado' : 'jugadores confirmados'}</Text>
      <Text className="font-sans text-body-sm text-dark-700">El detalle de esta sección todavía no está disponible.</Text>
    </View>
  )
}
