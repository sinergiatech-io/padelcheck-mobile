import { infiniteQueryOptions, useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/context/AuthContext'
import { ApiError, apiClient } from '@/lib/api-client'

export type GenderFilter = 'MALE' | 'FEMALE'
export type Criteria = { query: string; gender?: GenderFilter; categoryId?: string }
type Category = { id: string; code: string; name: string }
type Player = {
  playerId: string
  firstName: string
  lastName: string
  city: string | null
  gender: GenderFilter | 'OTHER' | null
  baseCategoryName: string | null
}
type PlayerPage = { items: Player[]; page: number; totalPages: number }

const timeoutMs = 15000

export type PartnerSearchScope = { eventId: string; divisionId: string; entryId?: string }

export function fetchPlayerPage({ query, gender, categoryId }: Criteria, page: number, signal: AbortSignal, excludeIds: string[] = [], scope?: PartnerSearchScope) {
  const params = new URLSearchParams({ page: String(page) })
  const text = query.trim()
  if (text.length >= 2) params.set('q', text)
  if (gender) params.set('gender', gender)
  if (categoryId) params.set('categoryId', categoryId)
  if (scope) {
    params.set('eventId', scope.eventId)
    params.set('divisionId', scope.divisionId)
    if (scope.entryId) params.set('entryId', scope.entryId)
  }
  for (const id of excludeIds) params.append('excludePlayerIds', id)
  return apiClient.get<PlayerPage>('/players/search?' + params, { signal, timeoutMs })
}

export function usePlayerSearch({ query, gender, categoryId }: Criteria) {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const text = query.trim()
  const active = text.length >= 2 || Boolean(gender) || Boolean(categoryId)
  const categories = useQuery({
    queryKey: ['global-category-catalog'],
    queryFn: ({ signal }) => apiClient.get<Category[]>('/categories', { signal, timeoutMs }),
    staleTime: 60 * 60 * 1000,
    retry: false,
  })
  const searchOptions = infiniteQueryOptions({
    queryKey: ['player-search', user?.userId, text, gender, categoryId],
    enabled: active && Boolean(user),
    initialPageParam: 0,
    retry: false,
    queryFn: ({ pageParam, signal }) => fetchPlayerPage({ query: text, gender, categoryId }, pageParam, signal),
    getNextPageParam: page => page.page + 1 < page.totalPages ? page.page + 1 : undefined,
  })
  const results = useInfiniteQuery(searchOptions)

  async function refreshFirstPage() {
    if (!searchOptions.enabled) return

    try {
      await queryClient.fetchInfiniteQuery({ ...searchOptions, pages: 1 })
    } catch {
      // The search query exposes the error while retaining its previous pages.
    }
  }

  const restricted = results.error instanceof ApiError && [401, 403].includes(results.error.status)
  return { categories, results, active, refreshFirstPage, rows: restricted ? [] : results.data?.pages.flatMap(page => page.items) ?? [] }
}

export function categoryLabel(player: Player) {
  if (!player.baseCategoryName) return 'Sin categoría'
  return [player.baseCategoryName, player.gender === 'MALE' ? 'Caballeros' : player.gender === 'FEMALE' ? 'Damas' : ''].filter(Boolean).join(' ')
}

export const genderOptions = [
  { label: 'Todos', value: undefined },
  { label: 'Caballeros', value: 'MALE' },
  { label: 'Damas', value: 'FEMALE' },
] as const
