import { accessError, isEventUnavailable, useDiscoveredEvent } from '@/features/events/api/events.api'
import { useRefreshControl } from '@/hooks/use-refresh-control'

export function useEventQuery(eventId: string | undefined) {
  const query = useDiscoveredEvent(eventId)
  const permission = accessError(query.error)
  const unavailable = isEventUnavailable(query.error)
  const { refreshing, onRefresh } = useRefreshControl(async () => {
    if (eventId && !permission && !unavailable) await query.refetch({ cancelRefetch: false })
  })
  return { event: query.data, query, refreshing, onRefresh, permission, unavailable }
}
