import { useEffect, useState } from 'react'
import { useInfiniteQuery } from '@tanstack/react-query'
import { useAuth } from '@/context/AuthContext'
import { registrationAccessDenied } from '../api/registration.api'
import { fetchPlayerPage, type PartnerSearchScope } from '@/features/players/use-player-search'
import { formatPlayerSearchCategory } from '@/lib/player-search-label'
import type { EnrollablePlayer } from '../types'

export function usePartnerSearch(scope: PartnerSearchScope, text: string, active: boolean, excludeIds: string[]) {
  const { user } = useAuth()
  const [query, setQuery] = useState('')
  const trimmed = text.trim()
  const requested = trimmed.length >= 2 ? trimmed : ''
  useEffect(() => {
    const timer = setTimeout(() => setQuery(requested), 200)
    return () => clearTimeout(timer)
  }, [requested])
  const settled = requested === query
  const results = useInfiniteQuery({
    queryKey: ['enrollment-partner-search', user?.userId, scope, excludeIds, query],
    enabled: Boolean(user) && active && settled,
    initialPageParam: 0,
    retry: false,
    queryFn: ({ pageParam, signal }) => fetchPlayerPage({ query }, pageParam, signal, excludeIds, scope),
    getNextPageParam: page => page.page + 1 < page.totalPages ? page.page + 1 : undefined,
  })
  const players: EnrollablePlayer[] = active && settled && !registrationAccessDenied(results.error)
    ? results.data?.pages.flatMap(page => page.items.map(item => ({
        id: item.playerId,
        name: [item.firstName, item.lastName].filter(Boolean).join(' '),
        location: item.city ?? '',
        category: formatPlayerSearchCategory(item),
      }))) ?? []
    : []
  return { results, players, loading: active && (!settled || results.isPending) }
}
