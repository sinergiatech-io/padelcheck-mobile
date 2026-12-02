import { apiClient } from '@/lib/api-client'
import type { SchedulingMode } from './tournament-generation'
import type { FixtureMatch, MatchWrite, Standing } from './match-fixture'
import type { Calendar, ClubEvent, ClubEventDetail, EventDraft, Preset, RegistrationWindow, VenueOption } from './event-model'

const base = (clubId: string) => '/clubs/' + encodeURIComponent(clubId) + '/events'
const eventPath = (clubId: string, eventId: string) => base(clubId) + '/' + encodeURIComponent(eventId)
const divisionPath = (clubId: string, eventId: string, divisionId: string) =>
  eventPath(clubId, eventId) + '/divisions/' + encodeURIComponent(divisionId)
const timeoutMs = 15000

export const clubEvents = {
  generate: (clubId: string, eventId: string, schedulingMode: SchedulingMode) =>
    apiClient.post<ClubEventDetail>(eventPath(clubId, eventId) + '/generate', { schedulingMode }, { timeoutMs: 60_000 }),
  fixture: (clubId: string, eventId: string, divisionId: string, signal?: AbortSignal) =>
    apiClient.get<FixtureMatch[]>(divisionPath(clubId, eventId, divisionId) + '/matches',
      { signal, timeoutMs }),
  standings: (clubId: string, eventId: string, divisionId: string, zoneId: string, signal?: AbortSignal) =>
    apiClient.get<Standing[]>(divisionPath(clubId, eventId, divisionId) + '/zones/' + encodeURIComponent(zoneId) + '/standings',
      { signal, timeoutMs }),
  saveMatch: (clubId: string, eventId: string, divisionId: string, matchId: string, correction: boolean, write: MatchWrite) => {
    const path = divisionPath(clubId, eventId, divisionId) + '/matches/' + encodeURIComponent(matchId) + '/' + write.kind
    if (write.kind === 'schedule') return apiClient.patch<FixtureMatch>(path, write.body, { timeoutMs })
    return correction ? apiClient.put<FixtureMatch>(path, write.body, { timeoutMs })
      : apiClient.post<FixtureMatch>(path, write.body, { timeoutMs })
  },
  list: (clubId: string, signal?: AbortSignal) => apiClient.get<ClubEvent[]>(base(clubId), { signal, timeoutMs }),
  detail: (clubId: string, eventId: string, signal?: AbortSignal) =>
    apiClient.get<ClubEventDetail>(eventPath(clubId, eventId), { signal, timeoutMs }),
  infrastructure: (clubId: string, signal?: AbortSignal) =>
    apiClient.get<VenueOption[]>(base(clubId) + '/infrastructure', { signal, timeoutMs }),
  preview: (clubId: string, preset: Preset, startDate: string, endDate: string, signal?: AbortSignal) =>
    apiClient.get<Calendar>(base(clubId) + '/calendar-preview?' +
      new URLSearchParams({ preset, startDate, endDate }).toString(), { signal, timeoutMs }),
  update: (clubId: string, eventId: string, draft: EventDraft | RegistrationWindow) =>
    apiClient.patch<ClubEventDetail>(eventPath(clubId, eventId), draft, { timeoutMs }),
  registrationTransition: (clubId: string, eventId: string, action: 'open' | 'close') =>
    apiClient.post<ClubEventDetail>(eventPath(clubId, eventId) + '/' + action + '-inscription', undefined, { timeoutMs }),
  publicationTransition: (clubId: string, eventId: string, action: 'publish' | 'unpublish') =>
    apiClient.post<ClubEventDetail>(eventPath(clubId, eventId) + '/' + action, undefined, { timeoutMs }),
  cancel: (clubId: string, eventId: string) =>
    apiClient.post<ClubEventDetail>(eventPath(clubId, eventId) + '/cancel', undefined, { timeoutMs }),
}
