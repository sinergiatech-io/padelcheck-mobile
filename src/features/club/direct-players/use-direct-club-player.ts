import { useEffect, useRef, useState } from 'react'
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, apiClient } from '@/lib/api-client'

type Gender = 'MALE' | 'FEMALE'
type View = 'search' | 'create' | 'link'
interface Candidate {
  playerId: string
  firstName: string
  lastName: string
  email?: string
  gender: Gender | null
  baseCategoryName: string | null
}
interface CandidatesPage { items: Candidate[]; page: number; totalPages: number }
interface PlayerDraft { firstName: string; lastName: string; email: string; gender: Gender | ''; categoryId: string }
interface Result {
  outcome: 'CREATED' | 'EXISTING_PLAYER' | 'ACCOUNT_WITHOUT_PLAYER' | 'BLOCKED' | 'INELIGIBLE' | 'LINKED' | 'ALREADY_LINKED'
  player: Candidate | null
}

const draftInitial: PlayerDraft = { firstName: '', lastName: '', email: '', gender: '', categoryId: '' }
const options = { timeoutMs: 15000 }

export function fullName(player: Candidate) {
  return `${player.firstName} ${player.lastName}`.trim()
}

export function candidateCategory(player: Candidate) {
  const branch = player.gender === 'MALE' ? 'Caballeros' : player.gender === 'FEMALE' ? 'Damas' : ''
  return [branch, player.baseCategoryName].filter(Boolean).join(' · ')
}

export function useDirectClubPlayer(accountId: string, clubId: string, origin: string, onReturn: () => void) {
  const client = useQueryClient()
  const [view, setView] = useState<View>('search')
  const [query, setQuery] = useState('')
  const [debounced, setDebounced] = useState('')
  const [draft, setDraft] = useState(draftInitial)
  const [candidate, setCandidate] = useState<Candidate>()
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [alreadyLinked, setAlreadyLinked] = useState(false)
  const [forbidden, setForbidden] = useState(false)
  const sending = useRef(false)
  const linkFrom = useRef<'search' | 'create'>('search')
  const path = `/clubs/${encodeURIComponent(clubId)}/players`
  const name = query.trim()
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(name), 250)
    return () => clearTimeout(timer)
  }, [name])
  const search = useInfiniteQuery({
    queryKey: ['club-link-candidates', accountId, clubId, name],
    queryFn: ({ pageParam, signal }) => {
      const params = new URLSearchParams({ q: name, page: String(pageParam) })
      return apiClient.get<CandidatesPage>(`${path}/candidates?${params}`, { ...options, signal })
    },
    enabled: view === 'search' && name === debounced && name.length >= 2 && !forbidden,
    initialPageParam: 0,
    getNextPageParam: last => last.page + 1 < last.totalPages ? last.page + 1 : undefined,
    retry: false,
  })
  const showSearch = name.length >= 2 && name === debounced
  const candidates = new Map<string, Candidate>()
  for (const page of (showSearch ? search.data?.pages : undefined) ?? []) {
    for (const player of page.items) candidates.set(player.playerId, player)
  }

  const fields: Partial<Record<keyof PlayerDraft, string>> = {}
  if (!draft.firstName.trim()) fields.firstName = 'Ingresá el nombre.'
  if (!draft.lastName.trim()) fields.lastName = 'Ingresá el apellido.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) fields.email = 'Ingresá un email válido.'
  if (!draft.gender) fields.gender = 'Seleccioná una rama.'
  if (!draft.categoryId) fields.categoryId = 'Seleccioná la categoría inicial.'

  function update<K extends keyof PlayerDraft>(field: K, value: PlayerDraft[K]) {
    setDraft(current => ({ ...current, [field]: value }))
    setError('')
  }

  function startCreate() {
    setError('')
    setView('create')
  }

  function select(player: Candidate, from: 'search' | 'create' = 'search') {
    setCandidate(player)
    setError('')
    setAlreadyLinked(false)
    linkFrom.current = from
    setView('link')
  }

  function back() {
    if (sending.current) return
    setError('')
    if (view === 'link') setView(linkFrom.current)
    else if (view === 'create') setView('search')
    else onReturn()
  }

  function finish(player: Candidate, message: string, changed = true) {
    if (changed) void client.invalidateQueries({ queryKey: ['club-linked-players', accountId, clubId], refetchType: 'none' })
    client.setQueryData(['club-players-addition', accountId, clubId, origin], { name: fullName(player), message })
    onReturn()
  }

  async function save() {
    if (sending.current || forbidden || (view !== 'create' && view !== 'link')) return
    if (view === 'create') {
      setSubmitted(true)
      if (Object.keys(fields).length) return
    } else if (!candidate || alreadyLinked) return
    sending.current = true
    setSaving(true)
    setError('')
    try {
      const result = view === 'create'
        ? await apiClient.post<Result>(path, {
          ...draft, firstName: draft.firstName.trim(), lastName: draft.lastName.trim(), email: draft.email.trim(),
        }, options)
        : await apiClient.put<Result>(`${path}/${encodeURIComponent(candidate!.playerId)}/link`, {}, options)
      const player = result.player
      switch (result.outcome) {
        case 'CREATED':
          if (player) return finish(player, 'Jugador creado y vinculado al club. Su acceso está pendiente de activación.')
          break
        case 'LINKED':
          if (player) return finish(player, 'Jugador vinculado al club.')
          break
        case 'EXISTING_PLAYER':
          if (player) return select({ ...player, email: draft.email.trim() }, 'create')
          break
        case 'ALREADY_LINKED':
          if (player) select({ ...candidate, ...player }, view === 'create' ? 'create' : linkFrom.current)
          else if (view === 'create') break
          setAlreadyLinked(true)
          return
        case 'ACCOUNT_WITHOUT_PLAYER':
          return setError('La cuenta ya existe. Su titular tiene que completar el registro de jugador.')
        case 'BLOCKED':
          return setError('Este jugador o su cuenta están bloqueados.')
        case 'INELIGIBLE':
          return setError('Este jugador no se puede vincular al club.')
      }
      setError('No pudimos confirmar el resultado. Reintentá.')
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 403) {
        setForbidden(true)
        setError('No tenés permiso para agregar jugadores a este club.')
      } else {
        setError('No pudimos guardar los cambios. Reintentá.')
      }
    } finally {
      sending.current = false
      setSaving(false)
    }
  }

  const denied = forbidden || (search.error instanceof ApiError && search.error.status === 403)
  return {
    view, query, setQuery, search, showSearch, candidates: [...candidates.values()],
    pending: name.length >= 2 && (debounced !== name || search.isPending),
    draft, errors: submitted ? fields : {}, update, candidate, saving, save, denied, error, alreadyLinked,
    startCreate, select, back, cancel: onReturn,
    locate: () => { if (candidate) finish(candidate, 'Este jugador ya está vinculado a tu club.', false) },
  }
}
