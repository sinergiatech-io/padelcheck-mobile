import { useState } from 'react'
import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native'
import * as ImagePicker from 'expo-image-picker'
import { LinearGradient } from 'expo-linear-gradient'
import { Button } from '@/components/ui/button'
import { API_BASE } from '@/lib/constants'
import { absoluteMedia } from '@/features/club/profile/club-profile-model'
import { clubEvents } from './event-api'
import { flyerFileError } from './event-model'
import { Copy, Notice, s } from './EventShell'

/**
 * Optional event flyer in wizard step 1 (KAN-278). The image is uploaded right away (upload-then-reference) and
 * only its key travels with the event. The preview uses the same franja size and crop as the event cards.
 */
export function EventFlyerField({ clubId, flyerUrl, onUploaded, onRemove, onUploadingChange }: {
  clubId: string
  flyerUrl: string | null
  onUploaded: (media: { mediaKey: string; url: string }) => void
  onRemove: () => void
  onUploadingChange: (uploading: boolean) => void
}) {
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const preview = absoluteMedia(flyerUrl, API_BASE)

  async function choose() {
    if (uploading) return
    // quality 1 keeps the original file: the service corrects the EXIF orientation of JPEGs.
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 })
    if (result.canceled || !result.assets[0]) return
    const asset = result.assets[0]
    const file = { uri: asset.uri, name: asset.fileName ?? 'flyer.jpg', type: asset.mimeType ?? 'image/jpeg' }
    const invalid = flyerFileError({ type: file.type, size: asset.fileSize })
    setError(invalid)
    if (invalid) return
    setUploading(true)
    onUploadingChange(true)
    try {
      onUploaded(await clubEvents.uploadFlyer(clubId, file))
    } catch {
      setError('No pudimos subir la imagen. Probá de nuevo.')
    } finally {
      setUploading(false)
      onUploadingChange(false)
    }
  }

  return <View style={styles.root}>
    <Copy strong>Flyer del evento (opcional)</Copy>
    <Copy muted>Se muestra en la tarjeta del evento. PNG, JPEG o WebP de hasta 5 MB.</Copy>
    <View style={[styles.preview, preview && styles.dark]}>
      {preview ? <Image source={{ uri: preview }} accessibilityLabel="Flyer del evento" resizeMode="cover" style={StyleSheet.absoluteFill} />
        : <LinearGradient colors={['#e5e8a0', '#eef0c1']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, styles.center]}>
          <Copy>Sin flyer</Copy>
        </LinearGradient>}
      {uploading && <View style={[StyleSheet.absoluteFill, styles.center, styles.busy]}>
        <ActivityIndicator accessibilityLabel="Subiendo flyer" color="#120F18" />
      </View>}
    </View>
    <View style={styles.actions}>
      <Button variant="secondary" style={[s.soft, styles.flex]} disabled={uploading} onPress={() => void choose()}>
        {preview ? 'Cambiar flyer' : 'Agregar flyer'}
      </Button>
      {preview && <Button variant="secondary" style={[s.danger, styles.flex]} disabled={uploading}
        onPress={() => { setError(null); onRemove() }}><Text className="font-inter-500" style={s.dangerText}>Quitar flyer</Text></Button>}
    </View>
    {error && <Notice error>{error}</Notice>}
  </View>
}

const styles = StyleSheet.create({
  root: { gap: 12 },
  preview: { height: 111, borderRadius: 16, overflow: 'hidden' },
  dark: { backgroundColor: '#120F18' },
  center: { alignItems: 'center', justifyContent: 'center' },
  busy: { backgroundColor: 'rgba(254,254,254,0.8)' },
  actions: { flexDirection: 'row', gap: 8 },
  flex: { flex: 1 },
})
