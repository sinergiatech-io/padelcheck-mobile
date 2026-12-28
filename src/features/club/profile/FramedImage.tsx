import { useMemo, useRef, useState } from 'react'
import { Image, PanResponder, View } from 'react-native'
import { coverFramingLayout, coverOverflow, dragCoverOffset, framedTransform, type ImageFraming } from './club-profile-model'

type Size = { width: number; height: number }

/** Render the saved framing consistently in the editor and the published profile. */
export function FramedImage({ uri, framingValue, mode, style, onDrag }: {
  uri: string
  framingValue: ImageFraming
  mode: 'contain' | 'cover'
  style: object
  /** Solo portada en el editor: arrastrar con el dedo en los dos ejes. */
  onDrag?: (offsetX: number, offsetY: number) => void
}) {
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [natural, setNatural] = useState<Size | null>(null)
  const drag = useRef({ startX: 0, startY: 0, overflowX: 0, overflowY: 0 })
  const latest = useRef({ framingValue, size, natural, onDrag })
  latest.current = { framingValue, size, natural, onDrag }
  const responder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => Boolean(latest.current.onDrag),
    onMoveShouldSetPanResponder: (_, g) => Boolean(latest.current.onDrag) && (Math.abs(g.dx) > 3 || Math.abs(g.dy) > 3),
    onPanResponderGrant: () => {
      const { framingValue: f, size: frame, natural: nat } = latest.current
      drag.current.startX = f.offsetX
      drag.current.startY = f.offsetY
      const overflow = nat ? coverOverflow(nat, frame, f.scale) : { x: 0, y: 0 }
      drag.current.overflowX = overflow.x
      drag.current.overflowY = overflow.y
    },
    onPanResponderMove: (_, g) => {
      const { startX, startY, overflowX, overflowY } = drag.current
      latest.current.onDrag?.(
        Math.round(dragCoverOffset(startX, g.dx, overflowX)),
        Math.round(dragCoverOffset(startY, g.dy, overflowY)),
      )
    },
  }), [])

  if (mode === 'cover') {
    // Portada: object-position equivalente + zoom desde ese punto. El logo (contain) no cambia.
    const layout = size.width > 0 ? coverFramingLayout(framingValue, natural, size) : null
    return (
      <View {...(onDrag ? responder.panHandlers : {})} style={[style, { overflow: 'hidden' }]} onLayout={e => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
        {layout && (
          <View pointerEvents="none" style={{ width: size.width, height: size.height, transform: [{ scale: layout.scale }], transformOrigin: layout.origin }}>
            <Image source={{ uri }} resizeMode={layout.known ? 'stretch' : 'cover'}
              onLoad={e => { const src = e.nativeEvent.source; if (src?.width && src?.height) setNatural({ width: src.width, height: src.height }) }}
              style={layout.image} />
          </View>
        )}
      </View>
    )
  }
  return (
    <View style={[style, { overflow: 'hidden' }]} onLayout={e => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
      {size.width > 0 && (
        <Image source={{ uri }} resizeMode={mode} style={{
          width: size.width,
          height: size.height,
          transform: [...framedTransform(framingValue, size.width, size.height)],
        }} />
      )}
    </View>
  )
}
