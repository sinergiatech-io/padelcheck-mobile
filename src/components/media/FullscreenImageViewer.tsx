import { Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

type FullscreenImageViewerProps = {
  url: string
  /** Accessible name of the image, e.g. "Flyer de Copa Primavera". */
  label: string
  /** Accessible name of the close button. */
  closeLabel: string
  onClose: () => void
}

/**
 * Fullscreen image on the dark brand background (KAN-278, same look as the web viewer). The whole image is
 * shown (contain). It closes with the X, a tap outside the image, or the Android Back button (onRequestClose).
 */
export function FullscreenImageViewer({ url, label, closeLabel, onClose }: FullscreenImageViewerProps) {
  const insets = useSafeAreaInsets()
  return <Modal visible animationType="fade" statusBarTranslucent onRequestClose={onClose}>
    <View style={styles.root}>
      <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={onClose} style={StyleSheet.absoluteFill} />
      <View pointerEvents="box-none" style={[styles.frame, { paddingTop: Math.max(64, insets.top + 56), paddingBottom: Math.max(16, insets.bottom) }]}>
        <Image source={{ uri: url }} accessibilityLabel={label} accessibilityIgnoresInvertColors resizeMode="contain" style={styles.image} />
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={onClose} hitSlop={8}
        style={[styles.close, { top: Math.max(12, insets.top + 8) }]}>
        <Text style={styles.closeText}>✕</Text>
      </Pressable>
    </View>
  </Modal>
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#120F18' },
  frame: { flex: 1, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  image: { width: '100%', height: '100%' },
  close: { position: 'absolute', right: 12, width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  closeText: { color: '#ffffff', fontSize: 22, lineHeight: 26 },
})
