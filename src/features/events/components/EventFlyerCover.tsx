import { useState, type ReactNode } from 'react'
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import { LinearGradient, type LinearGradientProps } from 'expo-linear-gradient'
import { API_BASE } from '@/lib/constants'
import { FullscreenImageViewer } from '@/components/media/FullscreenImageViewer'
import { absoluteMedia } from '@/features/club/profile/club-profile-model'
import { EventFlyerImage } from './EventFlyerImage'

type EventFlyerCoverProps = {
  flyerUrl?: string | null
  flyerPositionY?: number | null
  title: string
  /** Size and shape of the franja. Heights stay as they were before the flyer. */
  style: StyleProp<ViewStyle>
  /** Lime gradient shown when the event has no flyer (or it fails to load). */
  gradient: Pick<LinearGradientProps, 'colors' | 'locations' | 'start' | 'end'>
  /** Layout of the badges drawn over the franja. */
  overlayStyle: StyleProp<ViewStyle>
  children?: ReactNode
}

/**
 * Top franja of an event card (KAN-278): the club's flyer cropped to fill it, or the lime gradient
 * when there is none. Tapping the flyer opens it whole in the fullscreen viewer; the badges stay on top over a
 * soft dark scrim so they remain legible over any image.
 */
export function EventFlyerCover({ flyerUrl, flyerPositionY, title, style, gradient, overlayStyle, children }: EventFlyerCoverProps) {
  const url = absoluteMedia(flyerUrl, API_BASE) ?? undefined
  const [failedUrl, setFailedUrl] = useState<string>()
  const [viewing, setViewing] = useState(false)
  const flyer = url && failedUrl !== url ? url : undefined
  return <View style={[styles.root, style, flyer && styles.dark]}>
    {flyer ? <Pressable accessibilityRole="imagebutton" accessibilityLabel={'Ver flyer de ' + title}
      onPress={() => setViewing(true)} style={StyleSheet.absoluteFill}>
      <EventFlyerImage key={flyer} uri={flyer} position={flyerPositionY} onError={() => setFailedUrl(flyer)} />
      <LinearGradient pointerEvents="none" colors={['rgba(18,15,24,0.4)', 'rgba(18,15,24,0)']} style={styles.scrim} />
    </Pressable> : <LinearGradient {...gradient} style={StyleSheet.absoluteFill} />}
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, overlayStyle]}>{children}</View>
    {viewing && flyer && <FullscreenImageViewer url={flyer} label={'Flyer de ' + title} closeLabel="Cerrar flyer" onClose={() => setViewing(false)} />}
  </View>
}

const styles = StyleSheet.create({
  root: { position: 'relative', overflow: 'hidden' },
  dark: { backgroundColor: '#120F18' },
  scrim: { position: 'absolute', left: 0, right: 0, top: 0, height: 56 },
})
