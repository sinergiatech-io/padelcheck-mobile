import { useState } from 'react'
import { Image, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { SvgUri } from 'react-native-svg'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { actionLabel, invalidScore, pairLabel, showsTiebreak, windowClosed, type MatchOperation, type MatchWrite, type ThirdSetMode } from './match-fixture'
import type { ClubEventDetail } from './event-model'
import { Copy, Retry } from './EventShell'
import { useMatchEditor } from './use-match-editor'

const selectedIcon = require('@/assets/club-events/fixture-selected.svg')
const unselectedIcon = require('@/assets/club-events/fixture-unselected.svg')
const warningIcon = require('@/assets/club-events/fixture-warning.svg')
const errorIcon = require('@/assets/club-events/fixture-invalid.svg')
const closedIcon = require('@/assets/club-events/fixture-closed.svg')

export function MatchDialog({ clubId, event, operation, mode, busy, error, save, close }: {
  clubId: string; event: ClubEventDetail; operation: MatchOperation; mode: ThirdSetMode
  busy: boolean; error: string | null; save: (write: MatchWrite) => Promise<void>; close: () => void
}) {
  const insets = useSafeAreaInsets()
  const editor = useMatchEditor({ clubId, event, operation, mode, busy, error, save })
  const [selecting, setSelecting] = useState<'Sede' | 'Cancha' | null>(null)
  const { kind, match } = operation
  const scheduling = kind === 'schedule'
  const warning = kind === 'result' && match.status === 'UNSCHEDULED'
  const label = kind === 'result' && !match.result ? 'Cargar resultados'
    : kind === 'schedule' && match.status === 'SCHEDULED' ? 'Reprogramar partido' : actionLabel(kind, match)
  const submitLabel = kind === 'walkover' ? 'Confirmar' : warning ? 'Cargar resultado'
    : scheduling && match.status === 'UNSCHEDULED' ? 'Asignar' : 'Guardar'
  function dismiss() {
    if (busy) return
    if (selecting) setSelecting(null)
    else close()
  }
  return <Modal visible transparent animationType="fade" onRequestClose={dismiss}>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.overlay, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 }]}>
      <View accessibilityViewIsModal style={styles.dialog}>
        <ScrollView keyboardShouldPersistTaps="handled" bounces={false} contentContainerStyle={styles.content}>
          <Text accessibilityRole="header" className="font-inter-600" style={styles.title}>{label}</Text>
          {warning && !editor.message && <DialogNotice tone="warning" title="Este partido no tiene horario."
            detail="Podés cargar el resultado igual." />}
          {editor.message && <DialogNotice tone={editor.closed ? 'closed' : 'error'}
            title={editor.message === windowClosed ? 'Pasaron más de 24 horas.' : editor.message === invalidScore ? 'Revisá los sets.' : editor.message}
            detail={editor.message === windowClosed ? 'Este resultado ya no se puede corregir.'
              : editor.message === invalidScore ? 'El partido es al mejor de 3 y el marcador debe coincidir con la pareja ganadora.' : undefined} />}
          {scheduling ? <View style={styles.fields}>
            <Text className="font-inter-500" style={styles.muted}>Fecha</Text>
            <Input accessibilityLabel="Fecha" accessibilityHint="Formato año, mes, día" placeholder="AAAA-MM-DD" autoCapitalize="none"
              style={styles.field} editable={!busy} value={editor.when.date} onChangeText={date => editor.setWhen({ ...editor.when, date })} />
            <Text className="font-inter-500" style={styles.muted}>Hora</Text>
            <Input accessibilityLabel="Hora" placeholder="HH:MM" style={styles.field} editable={!busy}
              value={editor.when.time} onChangeText={time => editor.setWhen({ ...editor.when, time })} />
            <LocationSelect label="Sede" value={editor.venueId} options={editor.venues} change={editor.setVenue}
              open={selecting === 'Sede'} toggle={() => setSelecting(selecting === 'Sede' ? null : 'Sede')}
              disabled={busy || editor.infrastructure.isError} />
            <LocationSelect label="Cancha" value={editor.courtId} options={editor.courts} change={editor.setCourt}
              open={selecting === 'Cancha'} toggle={() => setSelecting(selecting === 'Cancha' ? null : 'Cancha')}
              disabled={busy || editor.infrastructure.isError} />
            {editor.infrastructure.isPending && <Copy muted>Cargando sedes y canchas…</Copy>}
            {editor.infrastructure.isError && <Retry retry={() => void editor.infrastructure.refetch()}>No pudimos cargar las canchas.</Retry>}
            {editor.infrastructure.isSuccess && !editor.venues.length && <Copy muted>No hay canchas activas asignadas al evento.</Copy>}
          </View> : <>
            <View accessibilityRole="radiogroup" style={styles.fields}>
              <Text className="font-inter-500" style={styles.legend}>{editor.walkover ? '¿Qué pareja no se presentó?' : 'Pareja ganadora'}</Text>
              {editor.pairs.map(pair => <Pressable key={pair.id} accessibilityRole="radio" style={styles.choice}
                disabled={busy || editor.readOnly} accessibilityState={{ checked: editor.selected === pair.id, disabled: busy || editor.readOnly }}
                onPress={() => editor.select(pair.id)}>
                <SvgUri uri={Image.resolveAssetSource(editor.selected === pair.id ? selectedIcon : unselectedIcon)?.uri ?? null} />
                <Copy>{pairLabel(pair)}</Copy>
              </Pressable>)}
            </View>
            {editor.walkover ? <Copy muted>La otra pareja gana el partido.</Copy> : <View style={styles.scoreList}>
              {editor.scores.map((score, index) => {
                const superTiebreak = index === 2 && mode === 'SUPER_TIEBREAK'
                const label = superTiebreak ? 'Super tie-break' : 'Set ' + (index + 1)
                return <View key={index} style={styles.scoreRow}>
                  <View style={styles.setLabel}><Copy strong>{label}</Copy>
                    {index === 2 && <Copy small muted>(si aplica)</Copy>}
                  </View>
                  <View style={styles.scoreGroup}>{(['home', 'away'] as const).map((side, position) =>
                    <View key={side} style={styles.scoreGroup}>
                      {position > 0 && <Copy muted>–</Copy>}
                      <Input accessibilityLabel={label + ', pareja ' + (position + 1)} keyboardType="number-pad"
                        editable={!busy && !editor.readOnly} value={score[side]} onChangeText={value => editor.editScore(index, side, value)} style={styles.scoreInput} />
                    </View>)}</View>
                  {!superTiebreak && showsTiebreak(score) && <View style={styles.tie}>
                    <View style={styles.scoreGroup}>{(['homeTiebreak', 'awayTiebreak'] as const).map((side, position) =>
                      <View key={side} style={styles.scoreGroup}>
                        {position > 0 && <Copy muted>–</Copy>}
                        <Input accessibilityLabel={label + ', tie-break pareja ' + (position + 1)} keyboardType="number-pad"
                          editable={!busy && !editor.readOnly} value={score[side]} onChangeText={value => editor.editScore(index, side, value)} style={styles.scoreInput} />
                      </View>)}</View>
                    <Copy small muted>Tie break</Copy>
                  </View>}
                </View>
              })}
            </View>}
          </>}
          <View style={styles.actions}>
            {editor.readOnly ? <Button style={styles.button} onPress={close}>Cerrar</Button> : <>
              <Button variant="secondary" style={[styles.button, scheduling || editor.walkover || warning ? styles.flatCancel : styles.cancel]}
                disabled={busy} onPress={close}>Cancelar</Button>
              <Button style={styles.button} loading={busy} disabled={busy || (scheduling && (!editor.venues.length || editor.infrastructure.isError))}
                onPress={editor.submit}>{submitLabel}</Button>
            </>}
          </View>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  </Modal>
}

function DialogNotice({ title, detail, tone }: { title: string; detail?: string; tone: 'warning' | 'error' | 'closed' }) {
  const icon = { warning: warningIcon, error: errorIcon, closed: closedIcon }[tone]
  return <View style={[styles.banner, styles[tone]]} accessibilityRole={tone === 'error' ? 'alert' : undefined} accessibilityLiveRegion="polite">
    <SvgUri uri={Image.resolveAssetSource(icon)?.uri ?? null} />
    <View style={styles.noticeCopy}><Copy strong>{title}</Copy>{detail && <Copy small muted>{detail}</Copy>}</View>
  </View>
}

function LocationSelect({ label, value, options, change, disabled, open, toggle }: {
  label: 'Sede' | 'Cancha'; value: string; options: { id: string; name: string }[]
  change: (id: string) => void; disabled: boolean; open: boolean; toggle: () => void
}) {
  const choice = options.find(item => item.id === value)?.name ?? (label === 'Sede' ? 'Elegí una sede' : 'Elegí una cancha')
  const blocked = disabled || options.length === 0
  return <>
    <Text className="font-inter-500" style={styles.muted}>{label}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={label + ': ' + choice}
      accessibilityState={{ expanded: open && !blocked, disabled: blocked }}
      style={[styles.field, styles.location]} disabled={blocked}
      onPress={() => { Keyboard.dismiss(); toggle() }}>
      <Copy muted={blocked}>{choice}</Copy>
    </Pressable>
    {open && !blocked && <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.options}>
      {options.map(option => <Pressable key={option.id} accessibilityRole="radio" accessibilityState={{ checked: option.id === value }}
        style={[styles.option, option.id === value && styles.optionSelected]}
        onPress={() => { change(option.id); toggle() }}>
        <Copy>{option.name}</Copy>
      </Pressable>)}
    </View>}
  </>
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 12, backgroundColor: '#00000073' },
  dialog: { width: '100%', maxWidth: 335, maxHeight: '100%', borderRadius: 16, backgroundColor: '#fff', overflow: 'hidden' },
  content: { padding: 20, gap: 16 },
  title: { fontSize: 16, lineHeight: 24, color: '#120f18' },
  legend: { color: '#7a7d24', fontSize: 14, lineHeight: 20 },
  muted: { color: '#687284', fontSize: 14, lineHeight: 20 },
  fields: { gap: 4 },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 30 },
  field: { minHeight: 42, borderColor: '#d5d5d5', borderRadius: 8, fontSize: 14 },
  location: { borderWidth: 1, justifyContent: 'center', paddingHorizontal: 11 },
  options: { borderWidth: 1, borderColor: '#e0e0e0', borderRadius: 8, overflow: 'hidden' },
  option: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 11 },
  optionSelected: { backgroundColor: '#f8f8e9' },
  scoreList: { gap: 12 },
  scoreRow: { flexDirection: 'row', gap: 6, alignItems: 'flex-start', minHeight: 48, flexWrap: 'wrap' },
  scoreGroup: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  setLabel: { alignSelf: 'center', width: 66 },
  scoreInput: { width: 35, height: 42, borderRadius: 12, paddingHorizontal: 0, textAlign: 'center', fontSize: 14, borderColor: '#e0e0e0' },
  tie: { marginLeft: 'auto', alignItems: 'center' },
  actions: { flexDirection: 'row', gap: 12, marginTop: 8 },
  button: { flex: 1, height: 42, borderRadius: 12, paddingHorizontal: 6 },
  cancel: { borderColor: '#e0e0e0' },
  flatCancel: { borderColor: 'transparent' },
  banner: { borderRadius: 8, borderWidth: 1, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  noticeCopy: { flex: 1 },
  warning: { borderColor: '#ffdca8', backgroundColor: '#fcf4e6' },
  error: { borderColor: '#fac5c5', backgroundColor: '#fdecec' },
  closed: { borderColor: '#e7e7e8', backgroundColor: '#f6f6f6' },
})
