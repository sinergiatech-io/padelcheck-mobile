import { useRef, useState } from 'react'
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button } from '@/components/ui/button'
import { Copy } from './EventShell'
import { pairLabel, type PairSwap, type ZonePairSelection, type zonesFor } from './match-fixture'

type Zones = ReturnType<typeof zonesFor>
type Field = 'first' | 'second'

export function PairSwapDialog({ zones, unavailableZones, blocked, busy, save, close }: {
  zones: Zones
  unavailableZones: string[]
  blocked: string | null
  busy: boolean
  save: (selection: PairSwap) => Promise<string | null>
  close: (saved?: boolean) => void
}) {
  const insets = useSafeAreaInsets()
  const [first, setFirst] = useState<ZonePairSelection | null>(null)
  const [second, setSecond] = useState<ZonePairSelection | null>(null)
  const [open, setOpen] = useState<Field | null>(null)
  const [error, setError] = useState<string | null>(null)
  const submitting = useRef(false)

  const firstLabel = selectionLabel(zones, first)
  const otherZones = zones.filter(zone => zone.id !== first?.zoneId)
  const secondLabel = firstLabel ? selectionLabel(otherZones, second) : null

  function dismiss() {
    if (busy || submitting.current) return
    if (open) setOpen(null)
    else close()
  }

  function select(field: Field, selection: ZonePairSelection) {
    if (field === 'first') {
      setFirst(selection)
      setSecond(null)
    } else {
      setSecond(selection)
    }
    setOpen(null)
    setError(null)
  }

  async function submit() {
    if (busy || submitting.current || blocked || !first || !second || !firstLabel || !secondLabel) return
    submitting.current = true
    setOpen(null)
    setError(null)
    try {
      const failure = await save({ first, second })
      if (failure) setError(failure)
      else close(true)
    } finally {
      submitting.current = false
    }
  }

  return <Modal visible transparent animationType="fade" onRequestClose={dismiss}>
    <View style={[styles.overlay, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 }]}>
      <View style={styles.dialog} accessibilityViewIsModal>
        <ScrollView bounces={false} contentContainerStyle={styles.content}>
          <Text accessibilityRole="header" className="font-inter-600" style={styles.title}>Intercambiar parejas</Text>
          <Copy muted>Cada pareja hereda los rivales, horarios y canchas del lugar que pasa a ocupar.</Copy>
          {!blocked && unavailableZones.length > 0 &&
            <Copy muted>Zonas con un partido en curso, resultado o walkover: {unavailableZones.join(', ')}.</Copy>}
          {(error || blocked) && <Text accessibilityRole="alert" accessibilityLiveRegion="polite"
            className="font-sans" style={styles.notice}>{error ?? blocked}</Text>}
          <PairField label="Primera pareja" placeholder="Elegí una pareja" zones={zones}
            value={firstLabel} selection={first} disabled={busy || !!blocked} open={open === 'first'}
            toggle={() => setOpen(open === 'first' ? null : 'first')} select={choice => select('first', choice)} />
          <PairField label="Segunda pareja" placeholder="Elegí una pareja de otra zona" zones={otherZones}
            value={secondLabel} selection={second} disabled={busy || !!blocked || !firstLabel} open={open === 'second'}
            toggle={() => setOpen(open === 'second' ? null : 'second')} select={choice => select('second', choice)} />
          <View style={styles.actions}>
            <Button variant="secondary" style={styles.button} disabled={busy}
              onPress={() => { if (!submitting.current) close() }}>Cancelar</Button>
            <Button style={styles.button} loading={busy} disabled={busy || !!blocked || !firstLabel || !secondLabel}
              onPress={() => void submit()}>Confirmar</Button>
          </View>
        </ScrollView>
      </View>
    </View>
  </Modal>
}

function selectionLabel(zones: Zones, selection: ZonePairSelection | null) {
  if (!selection) return null
  const zone = zones.find(candidate => candidate.id === selection.zoneId)
  const pair = zone?.pairs.get(selection.pairId)
  return zone && pair ? zone.name + ' · ' + pairLabel(pair) : null
}

function PairField({ label, placeholder, zones, value, selection, disabled, open, toggle, select }: {
  label: string
  placeholder: string
  zones: Zones
  value: string | null
  selection: ZonePairSelection | null
  disabled: boolean
  open: boolean
  toggle: () => void
  select: (selection: ZonePairSelection) => void
}) {
  return <View style={styles.field}>
    <Copy muted>{label}</Copy>
    <Pressable accessibilityRole="button" accessibilityLabel={label + ': ' + (value ?? placeholder)}
      accessibilityState={{ expanded: open && !disabled, disabled }} disabled={disabled} onPress={toggle}
      style={[styles.trigger, disabled && styles.disabled]}>
      <Copy muted={!value}>{value ?? placeholder}</Copy>
    </Pressable>
    {open && !disabled && <View style={styles.options}>
      {zones.map(zone => <View key={zone.id} accessibilityRole="radiogroup" accessibilityLabel={zone.name}>
        <Text accessibilityRole="header" className="font-inter-600" style={styles.zone}>{zone.name}</Text>
        {[...zone.pairs.values()].map(pair => {
          const checked = selection?.zoneId === zone.id && selection.pairId === pair.id
          return <Pressable key={pair.id} accessibilityRole="radio" accessibilityLabel={zone.name + ', ' + pairLabel(pair)}
            accessibilityState={{ checked }} style={[styles.option, checked && styles.selected]}
            onPress={() => select({ zoneId: zone.id, pairId: pair.id })}>
            <Copy>{pairLabel(pair)}</Copy>
          </Pressable>
        })}
      </View>)}
    </View>}
  </View>
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 16, backgroundColor: '#00000073' },
  dialog: { width: '100%', maxWidth: 335, maxHeight: '100%', borderRadius: 16, backgroundColor: '#fff', overflow: 'hidden' },
  content: { padding: 20, gap: 14 },
  title: { color: '#120f18', fontSize: 16, lineHeight: 24 },
  notice: { color: '#120f18', fontSize: 14, lineHeight: 20, padding: 10, borderRadius: 8, borderWidth: 1,
    borderColor: '#fac5c5', backgroundColor: '#fdecec' },
  field: { gap: 4 },
  trigger: { minHeight: 44, justifyContent: 'center', borderWidth: 1, borderColor: '#d5d5d5',
    borderRadius: 8, paddingHorizontal: 11, paddingVertical: 8 },
  disabled: { backgroundColor: '#f6f6f6' },
  options: { borderWidth: 1, borderColor: '#e0e0e0', borderRadius: 8, overflow: 'hidden' },
  zone: { color: '#605e64', backgroundColor: '#f6f7f8', paddingHorizontal: 11, paddingVertical: 6, fontSize: 13 },
  option: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 11, paddingVertical: 6 },
  selected: { backgroundColor: '#f8f8e9' },
  actions: { flexDirection: 'row', gap: 12, marginTop: 4 },
  button: { flex: 1, minHeight: 44, borderRadius: 12, paddingHorizontal: 6 },
})
