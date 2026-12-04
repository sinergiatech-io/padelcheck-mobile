import { useMemo, useRef, useState } from 'react'
import { Modal, PanResponder, StyleSheet, View } from 'react-native'
import { Button } from '@/components/ui/button'
import { EventFlyerImage } from '@/features/events/components/EventFlyerImage'
import { Copy, s } from './EventShell'

const previewHeight = 111

export function FlyerFramingDialog({ uri, close, confirm }: {
  uri: string
  close: () => void
  confirm: (position: number) => void
}) {
  const [position, setPosition] = useState(50)
  const [width, setWidth] = useState(0)
  const [source, setSource] = useState<{ width: number; height: number }>()
  const [failed, setFailed] = useState(false)
  const overflow = source?.width && source.height && width ? Math.max(0, width * source.height / source.width - previewHeight) : 0
  const drag = useRef({ position: 50, start: 50, overflow: 0 })
  drag.current.position = position
  drag.current.overflow = overflow
  const clamp = (next: number) => Math.round(Math.max(0, Math.min(100, next)))
  const responder = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, gesture) => drag.current.overflow > 0 && Math.abs(gesture.dy) > 3,
    onPanResponderGrant: () => { drag.current.start = drag.current.position },
    onPanResponderMove: (_, gesture) => {
      const { start, overflow: distance } = drag.current
      if (distance > 0) setPosition(clamp(start - gesture.dy * 100 / distance))
    },
  }), [])

  return <Modal transparent visible animationType="fade" onRequestClose={close}>
    <View style={styles.backdrop}>
      <View style={styles.dialog} accessibilityViewIsModal>
        <Copy strong>Ajustar encuadre</Copy>
        <Copy muted>Mové el flyer para elegir qué parte se ve en la tarjeta.</Copy>
        <View {...responder.panHandlers} style={styles.preview} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
          <EventFlyerImage uri={uri} position={position} label="Vista previa del flyer"
            onSize={setSource} onError={() => setFailed(true)} />
        </View>
        {failed ? <Copy>No pudimos abrir la imagen. Probá con otro archivo.</Copy> : <View style={styles.actions}>
          <Button variant="secondary" style={s.flex} disabled={!overflow || position === 100}
            onPress={() => setPosition(current => clamp(current + 10))}>Subir flyer</Button>
          <Button variant="secondary" style={s.flex} disabled={!overflow || position === 0}
            onPress={() => setPosition(current => clamp(current - 10))}>Bajar flyer</Button>
        </View>}
        <View style={styles.actions}>
          <Button variant="secondary" style={s.flex} onPress={close}>Cancelar</Button>
          <Button style={s.flex} disabled={!source || failed} onPress={() => confirm(position)}>Confirmar</Button>
        </View>
      </View>
    </View>
  </Modal>
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', padding: 16, backgroundColor: '#120f1873' },
  dialog: { width: '100%', maxWidth: 420, alignSelf: 'center', padding: 16, gap: 12, borderRadius: 16, backgroundColor: '#fefefe' },
  preview: { height: previewHeight, overflow: 'hidden', borderRadius: 12, backgroundColor: '#120f18' },
  actions: { flexDirection: 'row', gap: 8 },
})
