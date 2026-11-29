import { useEffect, useRef, useState } from 'react'
import { skipToken, useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, apiClient } from '@/lib/api-client'

interface LinkedPlayer {
  playerId: string
  firstName: string
  lastName: string
  gender: 'MALE' | 'FEMALE' | 'OTHER'
  effectiveCategoryName: string | null
  observed: boolean
  tournamentsPlayed: number
}

interface PlayerPage {
  items: LinkedPlayer[]
  page: number
  totalElements: number
  hasMore: boolean
}

interface Position { query: string; offset: number }
interface Addition { name: string; message: string }

function getPage(clubId: string, q: string, page: number, signal?: AbortSignal) {
  const params = new URLSearchParams({ q, page: String(page) })
  return apiClient.get<PlayerPage>(`/clubs/${encodeURIComponent(clubId)}/players?${params}`, { signal, timeoutMs: 15000 })
}

export function playerCategory(player: LinkedPlayer) {
  if (!player.effectiveCategoryName) return 'Sin categoría'
  const branch = player.gender === 'MALE' ? 'Caballeros' : player.gender === 'FEMALE' ? 'Damas' : ''
  return [player.effectiveCategoryName, branch].filter(Boolean).join(' ')
}

export function useLinkedPlayers(accountId: string, clubId: string, entry: string, enabled: boolean) {
  const client = useQueryClient()
  const entryKey = ['club-players-position', accountId, clubId, entry]
  const additionKey = ['club-players-addition', accountId, clubId, entry]
  const addition = useQuery<Addition | null>({ queryKey: additionKey, queryFn: skipToken }).data
  const lastAddition = useRef<Addition | null>(null)
  const [initial] = useState(() => client.getQueryData<Position>(entryKey) ?? { query: '', offset: 0 })
  const [query, setQuery] = useState(initial.query)
  const [debounced, setDebounced] = useState(initial.query.trim())
  const [notice, setNotice] = useState<Addition>()
  const [previous, setPrevious] = useState<Position>()
  const [position, setPosition] = useState({ offset: initial.offset })
  const offset = useRef(initial.offset)
  const name = query.trim().replace(/\s+/g, ' ')
  const key = ['club-linked-players', accountId, clubId, name]
  const refreshRequest = useRef<AbortController | null>(null)
  const [refreshError, setRefreshError] = useState<unknown>()
  const results = useInfiniteQuery({
    queryKey: key,
    queryFn: ({ signal, pageParam }) => getPage(clubId, name, pageParam, signal),
    initialPageParam: 0,
    getNextPageParam: page => page.hasMore ? page.page + 1 : undefined,
    enabled: enabled && debounced === name,
    staleTime: Infinity,
    retry: false,
  })

  useEffect(() => {
    if (debounced === name) return
    if (!name) { setDebounced(''); return }
    const timer = setTimeout(() => setDebounced(name), 250)
    return () => clearTimeout(timer)
  }, [debounced, name])

  useEffect(() => () => refreshRequest.current?.abort(), [])

  function changeQuery(next: string, nextOffset = 0) {
    refreshRequest.current?.abort()
    setRefreshError(undefined)
    setQuery(next)
    offset.current = nextOffset
    setPosition({ offset: nextOffset })
  }

  function remember() {
    client.setQueryData<Position>(entryKey, { query, offset: offset.current })
  }

  function applyAddition(added: Addition) {
    if (lastAddition.current === added) return
    lastAddition.current = added
    const previousPosition = { query, offset: offset.current }
    setPrevious(previousPosition)
    setNotice(added)
    const addedKey = ['club-linked-players', accountId, clubId, added.name.trim().replace(/\s+/g, ' ')]
    if (addedKey[3] !== name) client.removeQueries({ queryKey: addedKey, exact: true })
    else void client.invalidateQueries({ queryKey: addedKey, exact: true })
    changeQuery(added.name)
    client.setQueryData(additionKey, null)
  }

  function restorePrevious() {
    if (!previous) return
    changeQuery(previous.query, previous.offset)
    setPrevious(undefined)
    setNotice(undefined)
  }

  function edit(next: string) {
    if (next.trim() !== name) changeQuery(next)
    else setQuery(next)
    setNotice(undefined)
    if (!next) setPrevious(undefined)
  }

  const error = refreshError ?? results.error
  const denied = !enabled || (error instanceof ApiError && error.status === 403)
  const showPages = debounced === name && !denied
  const pages = showPages ? results.data?.pages : undefined
  const rows = new Map<string, LinkedPlayer>()
  for (const page of pages ?? []) {
    for (const row of page.items) rows.set(row.playerId, row)
  }

  async function refresh() {
    if (!enabled || refreshRequest.current || debounced !== name) return
    const controller = new AbortController()
    refreshRequest.current = controller
    setRefreshError(undefined)
    try {
      await client.cancelQueries({ queryKey: key, exact: true })
      const first = await getPage(clubId, name, 0, controller.signal)
      if (!controller.signal.aborted) client.setQueryData(key, { pages: [first], pageParams: [0] })
    } catch (failure) {
      if (!controller.signal.aborted) setRefreshError(failure)
    } finally {
      if (refreshRequest.current === controller) refreshRequest.current = null
    }
  }

  function loadMore(retry = false) {
    if (!showPages || !results.hasNextPage || results.isFetching || refreshRequest.current
      || (results.isFetchNextPageError && !retry)) return
    void results.fetchNextPage({ cancelRefetch: false })
  }

  return {
    addition, applyAddition, query, name, edit, remember, position, offset, notice, previous, restorePrevious,
    denied, rows: [...rows.values()], count: pages?.[0]?.totalElements, loaded: !!pages,
    pending: !denied && (!showPages || results.isPending), initialError: !denied && showPages && !pages && (results.isError || !!refreshError),
    loadingMore: results.isFetchingNextPage, incrementalError: results.isFetchNextPageError, refreshError: !!refreshError,
    hasMore: Boolean(results.hasNextPage), loadMore, refresh, retry: () => void results.refetch({ cancelRefetch: false }),
  }
}
