import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { Button } from '@/components/ui/button'
import { Copy, Retry, ROOT, Shell, replace, s, useManualRefresh } from './EventShell'
import type { ClubEventDetail } from './event-model'
import { savedTitle } from './division-model'
import { matchSlot, matchStatus, pairLabel } from './tournament-generation'
import { useDivisions } from './use-divisions'
import { useDivisionFixture } from './use-tournament-generation'

export function DivisionFixture({ clubId, event, divisionId, initiallyUnscheduled }: {
  clubId: string; event: ClubEventDetail; divisionId: string; initiallyUnscheduled: boolean
}) {
  const divisions = useDivisions(clubId, event.id)
  const division = divisions.data?.find(item => item.id === divisionId)
  const fixture = useDivisionFixture(clubId, event.id, divisionId)
  const refresh = useManualRefresh(fixture.refetch)
  const [onlyUnscheduled, setOnlyUnscheduled] = useState(initiallyUnscheduled)
  const matches = fixture.data ?? []
  const unscheduled = matches.filter(match => match.status === 'UNSCHEDULED')
  const visible = onlyUnscheduled && unscheduled.length > 0 ? unscheduled : matches
  return <Shell title={division ? savedTitle(division) : 'Fixture'} back={() => replace(ROOT + '/' + event.id)} refresh={refresh}>
    <Text accessibilityRole="header" className="font-inter-600" style={s.sectionTitle}>Partidos</Text>
    {fixture.isPending && <Copy>Cargando partidos…</Copy>}
    {fixture.isError && <Retry retry={() => void fixture.refetch()}>No pudimos cargar los partidos.</Retry>}
    {fixture.isSuccess && matches.length === 0 && <Copy>Todavía no hay partidos.</Copy>}
    {unscheduled.length > 0 && <Button variant="secondary" accessibilityState={{ selected: onlyUnscheduled }}
      style={[styles.filter, onlyUnscheduled && styles.selected]} onPress={() => setOnlyUnscheduled(value => !value)}>
      {'Sin programar (' + unscheduled.length + ')'}
    </Button>}
    {visible.map(match => <View key={match.id} style={[s.eventCard, styles.match]}>
      <Copy small muted>{match.stageType === 'GROUP_STAGE' ? 'Zona ' + match.zoneNumber : 'Cuadro · Ronda ' + match.roundNumber} · Partido {match.matchNumber}</Copy>
      <Copy strong>{pairLabel(match.homePair)} vs. {pairLabel(match.awayPair)}</Copy>
      {match.result && match.result.sets.length > 0 && <Copy>{match.result.sets.map(set => set.homeGames + '–' + set.awayGames).join(' · ')}</Copy>}
      <Copy muted>{matchStatus[match.status]}{match.scheduledStartAt &&
        ' · ' + [matchSlot(match.scheduledStartAt), match.venue?.name, match.court?.name].filter(Boolean).join(' · ')}</Copy>
    </View>)}
  </Shell>
}

const styles = StyleSheet.create({
  match: { padding: 16, gap: 4 },
  filter: { alignSelf: 'flex-start' },
  selected: { backgroundColor: '#eef0c1' },
})
