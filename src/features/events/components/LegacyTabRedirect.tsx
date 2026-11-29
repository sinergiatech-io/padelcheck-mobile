import { Redirect, useLocalSearchParams } from 'expo-router'
import { Text, View } from 'react-native'
import { useDiscoveredEvent } from '../api/events.api'
import { eventCategoryOpenEnrollmentPath, eventCategoryTabPath } from '../category-routes'

type LegacyTabRedirectProps = {
  tab: 'inscripciones' | 'clasificatoria' | 'cuadros'
  openEnrollment?: boolean
}

export function LegacyTabRedirect({ tab, openEnrollment = false }: LegacyTabRedirectProps) {
  const { eventId } = useLocalSearchParams<{ eventId: string }>()
  const query = useDiscoveredEvent(eventId)
  if (!eventId) return null
  if (query.isPending) {
    return (
      <View className="flex-1 bg-background p-4">
        <Text className="font-sans text-body-sm text-dark-700">Cargando…</Text>
      </View>
    )
  }
  const category = query.data?.categories[0]
  if (!category) return <Redirect href={`/events/${eventId}`} />
  return <Redirect href={openEnrollment
    ? eventCategoryOpenEnrollmentPath(eventId, category.id)
    : eventCategoryTabPath(eventId, category.id, tab)} />
}
