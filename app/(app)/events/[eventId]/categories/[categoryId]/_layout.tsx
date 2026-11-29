import { Link, Slot, useLocalSearchParams, usePathname } from 'expo-router'
import { Text, View } from 'react-native'
import { Button } from '@/components/ui/button'
import { CategoryScreenShell } from '@/features/events/components/CategoryScreenShell'
import { EventDetailNotice, EventDetailSkeleton } from '@/features/events/components/EventDetailStates'
import { EventMobileHeader } from '@/features/events/components/EventMobileHeader'
import { findEventCategory, getCategoryTabFromPathname } from '@/features/events/category-routes'
import { useEventQuery } from '@/features/events/hooks/use-event-query'

export default function EventCategoryLayout() {
  const { eventId, categoryId } = useLocalSearchParams<{ eventId: string; categoryId: string }>()
  const pathname = usePathname()
  const { event, query, refreshing, onRefresh, unavailable, permission } = useEventQuery(eventId)
  const category = findEventCategory(event, categoryId)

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
      activeTab={getCategoryTabFromPathname(pathname)}
      refreshing={refreshing}
      onRefresh={onRefresh}
    >
      <Slot />
    </CategoryScreenShell>
  )
}
