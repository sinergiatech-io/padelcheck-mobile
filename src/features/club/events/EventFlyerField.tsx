import { useState } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import * as ImagePicker from 'expo-image-picker'
import { LinearGradient } from 'expo-linear-gradient'
import { Button } from '@/components/ui/button'
import { API_BASE } from '@/lib/constants'
import { absoluteMedia } from '@/features/club/profile/club-profile-model'
import { EventFlyerImage } from '@/features/events/components/EventFlyerImage'
import { clubEvents } from './event-api'
import { flyerFileError } from './event-model'
import { Copy, Notice, s } from './EventShell'
import { FlyerFramingDialog } from './FlyerFramingDialog'

type SelectedFlyer = { uri: string; name: string; type: string }

/**
 * Optional event flyer in wizard step 1. The upload preserves the whole image after framing is confirmed.
 */
export function EventFlyerField({ clubId, flyerUrl, flyerPositionY, onUploaded, onRemove, onUploadingChange }: {
  clubId: string
  flyerUrl: string | null
  flyerPositionY?: number | null
  onUploaded: (media: { mediaKey: string; url: string }, position: number) => void
  onRemove: () => void
  onUploadingChange: (uploading: boolean) => void
}) {
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [candidate, setCandidate] = useState<SelectedFlyer | null>(null)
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
    setCandidate(file)
  }

  async function upload(file: SelectedFlyer, position: number) {
    setCandidate(null)
    setUploading(true)
    onUploadingChange(true)
    try {
      onUploaded(await clubEvents.uploadFlyer(clubId, file), position)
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
      {preview ? <EventFlyerImage key={preview} uri={preview} label="Flyer del evento" position={flyerPositionY} />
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
    {candidate && <FlyerFramingDialog uri={candidate.uri} close={() => setCandidate(null)}
      confirm={position => void upload(candidate, position)} />}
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
