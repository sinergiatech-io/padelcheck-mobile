import { Link, Slot, useLocalSearchParams, usePathname } from 'expo-router'
import { Text, View } from 'react-native'
import { Button } from '@/components/ui/button'
import { CategoryScreenShell } from '@/features/events/components/CategoryScreenShell'
import { EventDetailNotice, EventDetailSkeleton } from '@/features/events/components/EventDetailStates'
import { EventMobileHeader } from '@/features/events/components/EventMobileHeader'
import { findEventCategory, getCategoryTabFromPathname } from '@/features/events/category-routes'
import { useEventQuery } from '@/features/events/hooks/use-event-query'
import { hasPublishedMatches, matchAccessDenied, useCategoryMatches } from '@/features/events/api/category-matches.api'
import { useCategoryQualifier } from '@/features/events/api/category-qualifier.api'
import { useDivisionEntries } from '@/features/events/api/registration.api'
import { useRefreshControl } from '@/hooks/use-refresh-control'

export default function EventCategoryLayout() {
  const { eventId, categoryId } = useLocalSearchParams<{ eventId: string; categoryId: string }>()
  const pathname = usePathname()
  const { event, query, unavailable, permission } = useEventQuery(eventId)
  const category = findEventCategory(event, categoryId)
  const activeTab = getCategoryTabFromPathname(pathname)
  const registrationsTab = activeTab === 'inscripciones'
  const matchesTab = activeTab === 'partidos'
  const qualifierTab = activeTab === 'clasificatoria'
  const bracketsTab = activeTab === 'cuadros'
  const publishedMatches = !!event && hasPublishedMatches(event.status)
  const matches = useCategoryMatches(eventId, categoryId, matchesTab && !!category && publishedMatches)
  const publishedResults = publishedMatches && !permission && !unavailable
  const qualifier = useCategoryQualifier(eventId, categoryId, qualifierTab && !!category && publishedResults)
  const bracket = useCategoryMatches(eventId, categoryId, bracketsTab && !!category && publishedResults, 'ELIMINATION')
  const entries = useDivisionEntries(eventId, categoryId, registrationsTab && Boolean(category))
  const { refreshing, onRefresh } = useRefreshControl(async () => {
    if (!eventId || permission || unavailable) return
    const detail = query.refetch({ cancelRefetch: false })
    if (registrationsTab && category) {
      await Promise.all([detail, entries.refetch({ cancelRefetch: false })])
    } else if (matchesTab && category && publishedMatches) {
      await Promise.all([detail, matches.refetch({ cancelRefetch: false })])
    } else if (qualifierTab && category && publishedResults && !matchAccessDenied(qualifier.error)) {
      await Promise.all([detail, qualifier.refetch({ cancelRefetch: false })])
    } else if (bracketsTab && category && publishedResults && !matchAccessDenied(bracket.error)) {
      await Promise.all([detail, bracket.refetch({ cancelRefetch: false })])
    } else {
      await detail
    }
  })

  if (!eventId || !categoryId) return null
  if (!event || !category) {
    return (
      <View className="flex-1 bg-background">
        <EventMobileHeader title={event?.title ?? 'Detalle del evento'} backHref={event ? `/events/${eventId}` : '/events'} />
        <View className="gap-4 p-4">
          {!event && (query.isPending || query.isFetching) ? <EventDetailSkeleton /> : event ? (
            <>
              <Text className="font-sans text-body-sm text-dark-700">Categoría no encontrada.</Text>
              <Link href={`/events/${eventId}`} asChild><Button className="h-12">Volver al evento</Button></Link>
            </>
          ) : (
            <>
              <EventDetailNotice unavailable={unavailable} permission={permission} />
              {unavailable || permission ? (
                <Link href="/events" asChild><Button className="h-12">Volver a eventos</Button></Link>
              ) : <Button className="h-12" onPress={onRefresh}>Reintentar</Button>}
            </>
          )}
        </View>
      </View>
    )
  }

  return (
    <CategoryScreenShell
      key={category.id}
      event={event}
      category={category}
      activeTab={activeTab}
      refreshing={refreshing}
      onRefresh={onRefresh}
      entries={entries}
      matches={matches}
      publishedMatches={publishedMatches}
      qualifier={qualifier}
      bracket={bracket}
      publishedResults={publishedResults}
      detailError={query.error}
    >
      <Slot />
    </CategoryScreenShell>
  )
}
