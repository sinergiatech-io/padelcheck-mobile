import { Link, useLocalSearchParams } from 'expo-router'
import { Text, View } from 'react-native'
import { Button } from '@/components/ui/button'
import { RefreshableScrollView } from '@/components/ui/refreshable-scroll-view'
import { eventDetailDisplay } from '@/features/events/api/events.api'
import { ShareTournament } from '@/features/public-tournaments/ShareTournament'
import { EventCard } from '@/features/events/components/EventCard'
import { EventCategoryCard } from '@/features/events/components/EventCategoryCard'
import { EventDetailIcon, EventDetailNotice, EventDetailSkeleton } from '@/features/events/components/EventDetailStates'
import { EventMobileHeader } from '@/features/events/components/EventMobileHeader'
import { useEventQuery } from '@/features/events/hooks/use-event-query'

export default function EventDetailScreen() {
  const { eventId } = useLocalSearchParams<{ eventId: string }>()
  return <EventDetail key={eventId} eventId={eventId} />
}

function EventDetail({ eventId }: { eventId: string }) {
  const { event, query, refreshing, onRefresh, permission, unavailable } = useEventQuery(eventId)

  return (
    <View className="flex-1 bg-background">
      <EventMobileHeader title={event?.title ?? 'Detalle del evento'} />
      <RefreshableScrollView
        className="flex-1"
        contentContainerClassName="flex-grow gap-4 px-4 pb-6 pt-4"
        alwaysBounceVertical
        refreshing={refreshing}
        onRefresh={onRefresh}
      >
        {!event && (query.isPending || query.isFetching) && <EventDetailSkeleton />}
        {query.isError && (event || !query.isFetching) && (
          <>
            <EventDetailNotice unavailable={unavailable} permission={permission} />
            {unavailable || permission ? (
              <Link href="/events" asChild><Button className="h-12 w-full rounded-lg">Volver a eventos</Button></Link>
            ) : (
              <Button className="h-12 w-full rounded-lg" loading={refreshing} onPress={onRefresh}>Reintentar</Button>
            )}
          </>
        )}
        {event && (
          <>
            <EventCard event={eventDetailDisplay(event)} detail />
            {event.status !== 'DRAFT' && event.status !== 'CANCELLED' && <ShareTournament id={event.id} title={event.title} />}
            <View className="mt-2 gap-4">
              <View className="flex-row items-start justify-between gap-4">
                <Text accessibilityRole="header" className="font-inter-700 text-xl leading-7 text-black">Categorías</Text>
                <Text className="font-inter-500 text-body-sm leading-5 text-[#605e64]">
                  {event.categoryCount} {event.categoryCount === 1 ? 'categoría' : 'categorías'}
                </Text>
              </View>
              {event.categories.map(category => <EventCategoryCard key={category.id} event={event} category={category} />)}
              {event.categoryCount === 0 && (
                <View className="items-center gap-3 rounded-2xl border border-[#dfdfdf] bg-surface p-4">
                  <EventDetailIcon name="court" />
                  <View>
                    <Text className="text-center font-inter-500 text-body-sm leading-5 text-[#605e64]">Todavía no hay categorías para este evento</Text>
                    <Text className="text-center font-sans text-caption text-[#929195]">Las categorías aparecerán acá.</Text>
                  </View>
                </View>
              )}
            </View>
          </>
        )}
      </RefreshableScrollView>
    </View>
  )
}
