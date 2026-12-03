import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { apiClient, publicApiClient } from '@/lib/api-client'
import { parsePublic } from '@/features/club/profile/club-profile-model'

export const OPEN = 'open'
export const genders = { MALE: 'Caballeros', FEMALE: 'Damas' } as const
export type RankingGender = keyof typeof genders
type Category = { id: string; name: string; code: string }
export type Standing = {
  clubId: string
  clubName: string
  year: number
  gender: RankingGender
  categoryId: string | null
  playerId: string
  firstName: string
  lastName: string
  points: number
  position: number
}

const timeoutMs = 15000
const pageSize = 50
// Include the season before the first release, as shown in the ranking handoff.
const firstSelectableYear = 2025

export function rankingYears(date = new Date()) {
  const current = Number(new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Argentina/Buenos_Aires',
    year: 'numeric',
  }).format(date))
  return Array.from({ length: Math.max(1, current - firstSelectableYear + 1) }, (_, index) => current - index)
}

export function useRankingCategories() {
  return useQuery({
    queryKey: ['ranking-category-catalog'],
    queryFn: ({ signal }) => publicApiClient.get<Category[]>('/categories', { signal, timeoutMs }),
    staleTime: 60 * 60 * 1000,
    retry: false,
  })
}

export function useRankingClub(clubId: string) {
  return useQuery({
    queryKey: ['ranking-club', clubId],
    enabled: Boolean(clubId),
    queryFn: async ({ signal }) => parsePublic(await publicApiClient.get<unknown>(
      '/clubs/' + encodeURIComponent(clubId) + '/public', { signal, timeoutMs },
    )),
    retry: false,
  })
}

export function useLeaderboard(clubId: string, year: number, gender: RankingGender, category: string) {
  return useInfiniteQuery({
    queryKey: ['leaderboard', clubId, year, gender, category],
    enabled: Boolean(clubId && category),
    retry: false,
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => {
      const params = new URLSearchParams({ year: String(year), gender, page: String(pageParam), size: String(pageSize) })
      if (category !== OPEN) params.set('categoryId', category)
      return publicApiClient.get<Standing[]>('/public/clubs/' + encodeURIComponent(clubId) + '/ranking?' + params, { signal, timeoutMs })
    },
    // Results are ordered by points descending. A zero ends the visible standings.
    getNextPageParam: (last, _, page) => last.length === pageSize && last.every(row => row.points > 0) ? page + 1 : undefined,
  })
}

export function usePlayerRankings(playerId: string) {
  const years = rankingYears()
  return useQuery({
    queryKey: ['player-rankings', playerId, years[0]],
    retry: false,
    queryFn: async ({ signal }) => {
      const seasons = await Promise.all(years.map(async year => {
        const path = '/public/players/' + encodeURIComponent(playerId) + '/rankings'
        const rows: Standing[] = []
        let page = 0
        let entries: Standing[]
        do {
          const params = new URLSearchParams({ year: String(year), page: String(page), size: String(pageSize) })
          entries = await publicApiClient.get<Standing[]>(path + '?' + params, { signal, timeoutMs })
          rows.push(...entries.filter(row => row.points > 0))
          page += 1
        } while (entries.length === pageSize)
        return rows
      }))
      return seasons.flat()
    },
  })
}

export function groupPlayerRankings(rows: Standing[]) {
  const groups = new Map<string, { clubName: string; year: number; rows: Standing[] }>()
  for (const row of rows) {
    const key = row.clubId + ':' + row.year
    const group = groups.get(key) ?? { clubName: row.clubName, year: row.year, rows: [] }
    group.rows.push(row)
    groups.set(key, group)
  }
  return [...groups]
}

export function axisLabel(row: Standing, categories: Category[]) {
  const category = row.categoryId === null ? 'OPEN' : categories.find(item => item.id === row.categoryId)?.name ?? 'Categoría no disponible'
  return category + ' ' + genders[row.gender]
}

export const pointFields = [
  ['champion', 'Campeón'],
  ['runnerUp', 'Subcampeón'],
  ['semifinal', 'Semifinal'],
  ['quarterfinal', 'Cuartos'],
  ['roundOf16', 'Octavos'],
  ['roundOf32', '16avos'],
  ['roundOf64', '32avos'],
  ['groupEliminated', 'Perdedor de zona (no clasificó)'],
  ['groupEliminatedByWalkover', 'Perdedor de zona por W.O.'],
] as const

export const masterModes = [
  ['DATES_PLAYED_THEN_DRAW', 'Automático', 'El sistema muestra los 12 primeros. Si hay empate en el corte, se resuelve por fechas jugadas y luego por sorteo'],
  ['MANUAL', 'Manual', 'El club elige a 12 jugadores con puntos del ranking'],
] as const

type PointField = typeof pointFields[number][0]
type PointsTable = Record<PointField, number>
type MasterMode = typeof masterModes[number][0]
type Source = 'SYSTEM_DEFAULT' | 'CLUB_OVERRIDE'
type Settings = {
  clubId: string
  pointsTable: PointsTable
  pointsTableSource: Source
  masterSelectionMode: MasterMode
  masterSelectionModeSource: Source
}
type Draft = { points: Partial<Record<PointField, string>>; mode?: MasterMode }
type SettingsPatch = Partial<Pick<Settings, 'pointsTable' | 'masterSelectionMode'>>

export function useRankingSettings(clubId: string, userId: string) {
  const path = '/clubs/' + encodeURIComponent(clubId) + '/ranking-settings'
  const key = ['club-ranking-settings', userId, clubId]
  const client = useQueryClient()
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => apiClient.get<Settings>(path, { signal, timeoutMs }),
    staleTime: Infinity,
    refetchOnMount: 'always',
    retry: false,
  })
  const [draft, setDraft] = useState<Draft>({ points: {} })
  const saved = query.data
  const mutation = useMutation({
    mutationFn: (patch: SettingsPatch) => apiClient.patch<Settings>(path, patch, { timeoutMs }),
    onSuccess: updated => {
      client.setQueryData(key, updated)
      setDraft({ points: {} })
    },
  })
  const values = saved && Object.fromEntries(pointFields.map(([field]) =>
    [field, draft.points[field] ?? String(saved.pointsTable[field])],
  )) as Record<PointField, string> | undefined
  const mode = draft.mode ?? saved?.masterSelectionMode
  const invalid = values ? pointFields.filter(([field]) =>
    !/^\d+$/.test(values[field]) || Number(values[field]) > 2147483647,
  ).map(([field]) => field) : []
  const patch: SettingsPatch = {}
  if (saved && values && !invalid.length && pointFields.some(([field]) => Number(values[field]) !== saved.pointsTable[field])) {
    patch.pointsTable = Object.fromEntries(pointFields.map(([field]) => [field, Number(values[field])])) as PointsTable
  }
  if (saved && mode && mode !== saved.masterSelectionMode) patch.masterSelectionMode = mode
  const canSave = Boolean(saved && !query.isFetching && !invalid.length && Object.keys(patch).length)
  return {
    query, values, mode, invalid, mutation, canSave,
    setPoint(field: PointField, value: string) {
      mutation.reset()
      setDraft(previous => ({ ...previous, points: { ...previous.points, [field]: value } }))
    },
    setMode(value: MasterMode) {
      mutation.reset()
      setDraft(previous => ({ ...previous, mode: value }))
    },
    save() {
      if (canSave && !mutation.isPending) mutation.mutate(patch)
    },
  }
}
