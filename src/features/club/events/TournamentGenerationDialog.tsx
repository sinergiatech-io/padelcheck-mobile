import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { Button } from '@/components/ui/button'
import type { Division } from './division-model'
import type { ClubEventDetail } from './event-model'
import { Copy, s } from './EventShell'
import { calendarRequired, generationSummary, notEnoughPairs, schedulingOptions } from './tournament-generation'
import { useTournamentGeneration } from './use-tournament-generation'

export function TournamentGenerationDialog({ clubId, event, divisions, close }: {
  clubId: string; event: ClubEventDetail; divisions: Division[]; close: () => void
}) {
  const insets = useSafeAreaInsets()
  const summary = generationSummary(divisions)
  const { mode, select, busy, autoBlocked, error, generate } = useTournamentGeneration(clubId, event, close)
  const blocked = summary.insufficient || divisions.length === 0 || autoBlocked
  const errorMessage = error ?? (summary.insufficient ? notEnoughPairs : null)
  return <Modal visible transparent animationType="fade" onRequestClose={() => { if (!busy) close() }}>
    <View style={styles.overlay}>
      <View style={styles.sheet} accessibilityViewIsModal>
        <ScrollView bounces={false} contentContainerStyle={[styles.content, { paddingBottom: Math.max(36, insets.bottom) }]}>
          <View style={styles.handle} />
          <View style={styles.heading}>
            <Text accessibilityRole="header" className="font-inter-700" style={styles.title}>Generar torneo</Text>
            {errorMessage ? <Text accessibilityRole="alert" accessibilityLiveRegion="polite" className="font-inter-500"
              style={[s.copy, s.dangerText]}>{errorMessage}</Text>
              : <Copy muted>Se crearán zonas, partidos y cuadro eliminatorio.</Copy>}
          </View>
          <View style={styles.summary}>
            <Copy small muted>Resumen</Copy>
            <Text className="font-inter-500" style={s.copy}>{summary.total}</Text>
            <Copy small muted>{summary.breakdown}</Copy>
          </View>
          <View accessibilityRole="radiogroup" accessibilityLabel="Modo de programación" style={styles.choices}>
            <Text className="font-inter-600" style={s.copy}>Modo de programación</Text>
            {schedulingOptions.map(option => {
              const selected = mode === option.mode
              return <Pressable key={option.mode} accessibilityRole="radio" accessibilityLabel={option.title}
                accessibilityHint={option.hint} accessibilityState={{ checked: selected, disabled: busy }}
                disabled={busy} onPress={() => select(option.mode)} style={[styles.choice, selected && styles.selected]}>
                <View style={s.flex}><Copy strong>{option.title}</Copy><Copy muted>{option.hint}</Copy></View>
                <View style={[styles.circle, selected && styles.activeCircle]}>{selected && <View style={styles.dot} />}</View>
              </Pressable>
            })}
          </View>
          {autoBlocked && <Text accessibilityLiveRegion="polite" className="font-sans" style={styles.warning}>{calendarRequired}</Text>}
          <View style={styles.actions}>
            <Button variant="secondary" style={[styles.button, styles.cancel]} disabled={busy} onPress={close}>
              <Text className="font-inter-500" style={[s.copy, s.muted]}>Cancelar</Text>
            </Button>
            <Button style={[styles.button, blocked && styles.blocked]} className="disabled:opacity-100"
              disabled={busy || blocked} accessibilityState={{ busy }} accessibilityLabel={busy ? 'Generando torneo' : 'Generar'}
              onPress={() => void generate()}>
              {busy && <ActivityIndicator size="small" color="#120f18" />}
              <Text className="font-inter-500" style={[s.copy, blocked && s.muted]}>{busy ? 'Generando…' : 'Generar'}</Text>
            </Button>
          </View>
        </ScrollView>
      </View>
    </View>
  </Modal>
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#00000073' },
  sheet: { maxHeight: '90%', borderTopLeftRadius: 16, borderTopRightRadius: 16, backgroundColor: '#fefefe' },
  content: { gap: 16, paddingHorizontal: 24, paddingTop: 24 },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: '#dedede' },
  heading: { gap: 4 },
  title: { fontSize: 20, lineHeight: 28, color: '#120f18' },
  summary: { borderRadius: 8, paddingHorizontal: 12, paddingTop: 8, paddingBottom: 12, backgroundColor: '#f2f2f2' },
  choices: { gap: 6 },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 96, borderRadius: 12, borderWidth: 1,
    borderColor: '#929195', paddingHorizontal: 15, paddingVertical: 12 },
  selected: { borderColor: '#838815', backgroundColor: '#f8f8e9', borderWidth: 2, paddingHorizontal: 14 },
  circle: { borderRadius: 10, width: 20, height: 20, borderWidth: 1, borderColor: '#929195', alignItems: 'center', justifyContent: 'center' },
  activeCircle: { borderWidth: 2, borderColor: '#838815' },
  dot: { borderRadius: 5, width: 10, height: 10, backgroundColor: '#838815' },
  warning: { fontSize: 12, lineHeight: 16, color: '#a61414', borderWidth: 1, borderColor: '#ff9090',
    borderRadius: 8, backgroundColor: '#fde9eb', paddingHorizontal: 12, paddingVertical: 8 },
  actions: { flexDirection: 'row', gap: 14 },
  button: { flex: 1, height: 44, borderRadius: 8 },
  cancel: { borderColor: '#929195' },
  blocked: { backgroundColor: '#e3e3e5' },
})
