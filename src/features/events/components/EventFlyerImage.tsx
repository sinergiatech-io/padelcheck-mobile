import { useState } from 'react'
import { Image, StyleSheet, View, type ImageStyle } from 'react-native'

type Size = { width: number; height: number }

export function EventFlyerImage({ uri, position, label, onError, onSize }: {
  uri: string
  position?: number | null
  label?: string
  onError?: () => void
  onSize?: (size: Size) => void
}) {
  const [frame, setFrame] = useState<Size>()
  const [source, setSource] = useState<Size>()
  const align = position ?? 50
  let placement: ImageStyle | undefined
  if (align !== 50 && frame?.width && frame.height && source?.width && source.height) {
    const scale = Math.max(frame.width / source.width, frame.height / source.height)
    const width = source.width * scale
    const height = source.height * scale
    placement = {
      position: 'absolute', width, height,
      left: (frame.width - width) / 2,
      top: (frame.height - height) * align / 100,
    }
  }

  return <View style={StyleSheet.absoluteFill} onLayout={event => setFrame(event.nativeEvent.layout)}>
    <Image source={{ uri }} accessibilityLabel={label} resizeMode={placement ? 'stretch' : 'cover'}
      onLoad={event => {
        const loaded = event.nativeEvent.source
        setSource(loaded)
        onSize?.(loaded)
      }} onError={onError}
      style={placement ?? StyleSheet.absoluteFill} />
  </View>
}
