import { Redirect, useLocalSearchParams } from 'expo-router'
import { useDiscoveredEvent } from '@/features/events/api/events.api'
import { eventCategoryTabPath, getDefaultCategoryTab } from '@/features/events/category-routes'

export default function EventCategoryDefaultScreen() {
  const { eventId, categoryId } = useLocalSearchParams<{ eventId: string; categoryId: string }>()
  const { data: event } = useDiscoveredEvent(eventId)
  if (!event || !categoryId) return null
  return <Redirect href={eventCategoryTabPath(event.id, categoryId, getDefaultCategoryTab(event.status))} />
}
