import { Redirect, useLocalSearchParams } from 'expo-router'
import { canOpenEventEnrollment, useDiscoveredEvent } from '@/features/events/api/events.api'
import { eventCategoryTabPath, findEventCategory, isCategoryTab } from '@/features/events/category-routes'
import { EnrollmentModalAutoOpen } from '@/features/events/components/EnrollmentModalAutoOpen'

export default function EventCategoryTabScreen() {
  const { eventId, categoryId, tab } = useLocalSearchParams<{ eventId: string; categoryId: string; tab: string }>()
  const { data: event } = useDiscoveredEvent(eventId)
  const category = findEventCategory(event, categoryId)

  if (!eventId || !event || !category || !tab) return null
  if (!isCategoryTab(tab)) return <Redirect href={eventCategoryTabPath(eventId, categoryId, 'inscripciones')} />
  if (tab === 'inscripciones') return <EnrollmentModalAutoOpen allowed={canOpenEventEnrollment(event, category)} />
  return null
}
