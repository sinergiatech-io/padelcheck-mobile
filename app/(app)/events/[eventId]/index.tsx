import { useLocalSearchParams } from 'expo-router'
import { Text, View } from 'react-native'
import { Button } from '@/components/ui/button'
import { RefreshableScrollView } from '@/components/ui/refreshable-scroll-view'
import { accessError, eventDisplay, useDiscoveredEvent } from '@/features/events/api/events.api'
import { EventCard } from '@/features/events/components/EventCard'
import { EventMobileHeader } from '@/features/events/components/EventMobileHeader'
import { useRefreshControl } from '@/hooks/use-refresh-control'
import { ApiError } from '@/lib/api-client'

export default function EventDetailScreen() {
  const { eventId } = useLocalSearchParams<{ eventId: string }>()
  const event = useDiscoveredEvent(eventId)
  const permission = accessError(event.error)
  const unavailable = event.error instanceof ApiError && [400, 404].includes(event.error.status)
  const { refreshing, onRefresh } = useRefreshControl(async () => {
    if (!permission && !unavailable) await event.refetch({ cancelRefetch: false })
  })

  return (
    <View className="flex-1 bg-background">
      <EventMobileHeader eventId={eventId} title={permission || unavailable ? 'Evento' : event.data?.title ?? 'Evento'} />
      <RefreshableScrollView className="flex-1" contentContainerClassName="flex-grow gap-4 px-4 pb-24 pt-4"
        alwaysBounceVertical refreshing={refreshing} onRefresh={onRefresh}>
        {event.isLoading && <View accessibilityLabel="Cargando evento" className="h-[251px] rounded-2xl bg-[#ddd]" />}
        {event.data && !permission && !unavailable && <EventCard event={eventDisplay(event.data)} detail />}
        {event.isError && <View className="gap-2 rounded-2xl border border-divider bg-surface p-4">
          <Text accessibilityRole="alert">
            {permission ?? (unavailable ? 'Este torneo no está disponible.' : 'No pudimos cargar los detalles del evento.')}
          </Text>
          {!permission && !unavailable && <Button variant="ghost" onPress={onRefresh}>Reintentar</Button>}
        </View>}
      </RefreshableScrollView>
    </View>
  )
}
