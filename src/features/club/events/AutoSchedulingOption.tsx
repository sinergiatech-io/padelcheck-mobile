import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'
import { Copy, s } from './EventShell'
import { calendarCheckFailed, calendarChecking, schedulingOptions, type CalendarCheck } from './tournament-generation'

const auto = schedulingOptions[0]

/**
 * «Programación automática» while the club calendar is checked: selectable only when the calendar is complete.
 * Checking shows the brand loader (lime ActivityIndicator, as in ranking); incomplete/error keep it disabled with
 * an inline note, and error offers «Reintentar».
 */
export function AutoSchedulingOption({ check, selected, busy, select, retry, incompleteNote }: {
  check: CalendarCheck; selected: boolean; busy: boolean; select: () => void; retry: () => void; incompleteNote: string
}) {
  if (check === 'complete') {
    return <Pressable accessibilityRole="radio" accessibilityLabel={auto.title} accessibilityHint={auto.hint}
      accessibilityState={{ checked: selected, disabled: busy }} disabled={busy} onPress={select}
      style={[styles.choice, selected && styles.selected]}>
      <View style={s.flex}><Copy strong>{auto.title}</Copy><Copy muted>{auto.hint}</Copy></View>
      <View style={[styles.circle, selected && styles.activeCircle]}>{selected && <View style={styles.dot} />}</View>
    </Pressable>
  }
  if (check === 'checking') {
    return <View accessibilityRole="radio" accessibilityLabel={auto.title} accessibilityState={{ checked: false, disabled: true, busy: true }}
      style={[styles.choice, styles.checking]}>
      <View style={s.flex}>
        <Copy strong>{auto.title}</Copy>
        <View style={styles.status} accessibilityLiveRegion="polite">
          <ActivityIndicator size="small" color="#c9cf38" accessibilityLabel={calendarChecking} />
          <Copy muted>{calendarChecking}</Copy>
        </View>
      </View>
      <View style={styles.radioSpace} />
    </View>
  }
  const failed = check === 'error'
  return <View accessibilityRole="radio" accessibilityLabel={auto.title} accessibilityState={{ checked: false, disabled: true }}
    style={[styles.choice, styles.disabled]}>
    <View style={s.flex}>
      <Text className="font-inter-600" style={[s.copy, s.strong, styles.dimmed]}>{auto.title}</Text>
      {!failed && <Text className="font-sans" style={[s.copy, styles.dimmed]}>{auto.hint}</Text>}
      <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.note, failed && styles.noteRow]}>
        <Text className="font-sans" style={styles.noteText}>{failed ? calendarCheckFailed : incompleteNote}</Text>
        {failed && <Pressable accessibilityRole="button" accessibilityLabel="Reintentar" disabled={busy} onPress={retry} style={styles.retry}>
          <Text className="font-inter-600" style={styles.retryText}>Reintentar</Text>
        </Pressable>}
      </View>
    </View>
    <View style={[styles.circle, styles.offCircle]} />
  </View>
}

const styles = StyleSheet.create({
  choice: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 96, borderRadius: 12, borderWidth: 1,
    borderColor: '#929195', paddingHorizontal: 15, paddingVertical: 12 },
  selected: { borderColor: '#838815', backgroundColor: '#f8f8e9', borderWidth: 2, paddingHorizontal: 14 },
  checking: { borderColor: '#c4c3c6', backgroundColor: '#fafafa' },
  disabled: { borderColor: '#dedee0', backgroundColor: '#f7f7f8' },
  dimmed: { color: '#8a888e' },
  status: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  radioSpace: { width: 20, height: 20 },
  circle: { borderRadius: 10, width: 20, height: 20, borderWidth: 1, borderColor: '#929195', alignItems: 'center', justifyContent: 'center' },
  activeCircle: { borderWidth: 2, borderColor: '#838815' },
  offCircle: { borderColor: '#c4c3c6', backgroundColor: '#f2f2f2' },
  dot: { borderRadius: 5, width: 10, height: 10, backgroundColor: '#838815' },
  note: { marginTop: 8, gap: 8, borderWidth: 1, borderColor: '#ff9090', borderRadius: 8, backgroundColor: '#fde9eb',
    paddingHorizontal: 10, paddingVertical: 6 },
  noteRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  noteText: { flexShrink: 1, fontSize: 12, lineHeight: 16, color: '#a61414' },
  retry: { height: 28, justifyContent: 'center', borderWidth: 1, borderColor: '#929195', borderRadius: 6,
    backgroundColor: '#fefefe', paddingHorizontal: 8 },
  retryText: { fontSize: 12, lineHeight: 16, color: '#120f18' },
})
