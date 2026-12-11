import { useQuery } from '@tanstack/react-query'
import type { AccessContextSummary } from '@/types/auth'
import { clubEvents } from '@/features/club/events/event-api'
import { listKey } from '@/features/club/events/use-club-events'
import { planApi } from '@/features/club/plan/plan-api'
import { apiClient, ApiError } from '@/lib/api-client'
import { dashboardSchema } from './dashboard-schema'

const queryOptions = { retry: false, retryOnMount: false, refetchOnMount: (query: { state: { error: unknown } }) => !accessDenied(query.state.error) } as const

export function useClubDashboard(clubId: string, userId: string, context: AccessContextSummary) {
  const canReadEvents = context.permissions?.includes('MANAGE_TOURNAMENTS') === true
  const canReadPlan = context.permissions?.includes('VIEW_BILLING') === true
  const scope = [userId, context.membershipId] as const
  const events = useQuery({
    ...queryOptions,
    queryKey: [...listKey(clubId), 'dashboard', ...scope],
    enabled: canReadEvents,
    queryFn: async ({ signal }) => {
      const list = await clubEvents.list(clubId, signal)
      if (!Array.isArray(list)) throw new Error('Invalid club events response')
      return list
    },
  })
  const plan = useQuery({
    ...queryOptions,
    queryKey: ['club-dashboard-plan', clubId, ...scope],
    enabled: canReadPlan,
    queryFn: async ({ signal }) => {
      const usage = await planApi.usage(clubId, null, signal)
      if (usage.clubId !== clubId || usage.event !== null) throw new Error('Invalid club plan scope')
      return usage
    },
  })

  const eventList = canReadEvents && !accessDenied(events.error) ? events.data : undefined
  const eventCount = eventList?.length
  const details = useQuery({
    ...queryOptions,
    queryKey: ['club-dashboard-details', clubId, ...scope],
    enabled: Boolean(eventCount),
    queryFn: async ({ signal }) => {
      const result = dashboardSchema.parse(await apiClient.get<unknown>(
        '/clubs/' + encodeURIComponent(clubId) + '/dashboard', { signal, timeoutMs: 15000 }))
      if (result.clubId !== clubId) throw new Error('Invalid dashboard club scope')
      return result
    },
    refetchInterval: query => accessDenied(query.state.error) ? false : 60_000,
  })
  const effectivePlan = canReadPlan && !accessDenied(plan.error) ? plan.data : undefined
  const canCreate = canReadEvents && context.clubStatus === 'ACTIVE' && !accessDenied(events.error)
  const refresh = async () => {
    await Promise.all([
      canReadEvents && events.refetch({ cancelRefetch: false }),
      canReadPlan && plan.refetch({ cancelRefetch: false }),
      Boolean(eventCount) && details.refetch({ cancelRefetch: false }),
    ])
  }

  return {
    eventCount, eventList, effectivePlan, canCreate, refresh, details,
    showWelcome: eventCount === 0 && context.initialSetupStatus === 'COMPLETED' && context.clubStatus === 'ACTIVE',
    loading: (canReadEvents && events.isPending) || (canReadPlan && plan.isPending),
    fetching: events.isFetching || plan.isFetching || details.isFetching,
    failed: (canReadEvents && events.isError) || (canReadPlan && plan.isError),
  }
}

function accessDenied(error: unknown) {
  return error instanceof ApiError && (error.status === 401 || error.status === 403)
}
