import { setStringAsync } from 'expo-clipboard'
import { useState, type ReactNode } from 'react'
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button } from '@/components/ui/button'
import { tournamentPath, tournamentUrl } from '@/features/public-tournaments/api'
import { actionBlock, actionsByStatus, hubActions, type HubAction } from './event-hub-actions'
import { RegistrationDialog } from './EventRegistrationControls'
import { registrationDeadline, type useRegistrationActions } from './registration-window'
import type { ClubEventDetail } from './event-model'
import { Copy, Notice, push, s } from './EventShell'
import { SvgUri } from 'react-native-svg'

const icons: Record<HubAction, number> = {
  open: require('@/assets/club-events/hub-action-open.svg'),
  publish: require('@/assets/club-events/hub-action-publish.svg'),
  edit: require('@/assets/club-events/hub-action-edit.svg'),
  unpublish: require('@/assets/club-events/hub-action-unpublish.svg'),
  close: require('@/assets/club-events/hub-action-close.svg'),
  window: require('@/assets/club-events/hub-action-window.svg'),
  generate: require('@/assets/club-events/hub-action-generate.svg'),
  manage: require('@/assets/club-events/hub-action-manage.svg'),
  history: require('@/assets/club-events/hub-action-history.svg'),
  copy: require('@/assets/club-events/hub-action-copy.svg'),
  public: require('@/assets/club-events/hub-action-public.svg'),
  cancel: require('@/assets/club-events/hub-action-cancel.svg'),
}

const windowErrors = new Set([
  'EVENT_REGISTRATION_WINDOW_MISSING', 'EVENT_REGISTRATION_WINDOW_NOT_STARTED', 'EVENT_REGISTRATION_WINDOW_EXPIRED',
])

type Props = {
  event: ClubEventDetail
  actions: ReturnType<typeof useRegistrationActions>
  categoryCount: number | undefined
  inactive: boolean
  open: boolean
  close: () => void
  edit: () => void
  cancel: () => void
  generate: () => void
  showCategories: () => void
  confirmation?: ReactNode
  closeConfirmation: () => void
}

export function EventHubActions({ event, actions, categoryCount, inactive, open, close, edit, cancel, generate, showCategories, confirmation, closeConfirmation }: Props) {
  const insets = useSafeAreaInsets()
  const [dialog, setDialog] = useState<'window' | 'close' | 'unpublish' | null>(null)
  const [operation, setOperation] = useState<HubAction | null>(null)
  const [clipboard, setClipboard] = useState<'copied' | 'failed' | null>(null)

  function show(next: typeof dialog) {
    actions.clearError()
    setDialog(next)
  }

  function dismiss() {
    show(null)
    close()
  }

  async function run(action: HubAction) {
    if (actions.busy || actionBlock(action, categoryCount, inactive)) return
    if (action === 'open' || action === 'publish') {
      const now = Date.now()
      if (action === 'open' && (!event.registrationOpenAt || !event.registrationCloseAt
        || now < Date.parse(event.registrationOpenAt) || now >= Date.parse(event.registrationCloseAt))) {
        show('window')
        return
      }
      setOperation(action)
      if (await actions.apply(action, code => {
        if (action === 'open' && code && windowErrors.has(code)) setDialog('window')
      })) { close(); setOperation(null) }
      return
    }
    if (action === 'window' || action === 'close' || action === 'unpublish') {
      show(action)
      return
    }
    close()
    if (action === 'copy') {
      try {
        if (!await setStringAsync(tournamentUrl(event.id))) throw new Error('Clipboard unavailable')
        setClipboard('copied')
      } catch {
        setClipboard('failed')
      }
    } else if (action === 'public') push(tournamentPath(event.id))
    else if (action === 'edit') edit()
    else if (action === 'cancel') cancel()
    else if (action === 'generate') generate()
    else showCategories()
  }

  return <>
    {clipboard && <Notice error={clipboard === 'failed'}>{clipboard === 'copied' ? 'Enlace copiado' : 'No pudimos copiar el enlace. Volvé a intentar.'}</Notice>}
    {(open || dialog || confirmation) && <Modal transparent animationType="none" onRequestClose={() => {
      if (confirmation) closeConfirmation()
      else if (!actions.busy) dismiss()
    }}>
      {confirmation ?? (dialog ? <RegistrationDialog event={event} kind={dialog} actions={actions} close={dismiss} />
        : <View style={s.sheetOverlay}>
          <Pressable accessibilityRole="button" accessibilityLabel="Cerrar acciones" style={StyleSheet.absoluteFill}
            onPress={() => { if (!actions.busy) dismiss() }} />
          <View style={[s.sheet, { paddingBottom: Math.max(36, insets.bottom) }]} accessibilityViewIsModal>
            <View style={s.handle} />
            <Text accessibilityRole="header" className="font-inter-600" style={s.sectionTitle}>Acciones del evento</Text>
            <ScrollView bounces={false}>
              {actionsByStatus[event.status].map(action => {
                const [actionLabel, description] = hubActions[action]
                const label = action === 'window' && event.status !== 'INSCRIPTION_OPEN'
                  ? (event.registrationOpenAt && event.registrationCloseAt ? 'Editar ventana' : 'Configurar ventana')
                  : actionLabel
                const blocked = actionBlock(action, categoryCount, inactive)
                const busy = actions.busy && operation === action
                const deadline = registrationDeadline(event.registrationCloseAt)
                return <View key={action} style={action === 'cancel' && s.menuDivider}>
                  <Button variant="ghost" loading={busy} loadingLabel={label + ' en curso'} disabled={Boolean(blocked) || actions.busy}
                    onPress={() => void run(action)} style={styles.action} accessibilityLabel={blocked ? label + '. ' + blocked : label}>
                    <View style={styles.actionContent}>
                      <View style={styles.iconSlot}><SvgUri uri={Image.resolveAssetSource(icons[action])?.uri ?? null} /></View>
                      <View style={s.flex}>
                        <Text className="font-inter-600" style={[s.copy, blocked ? s.muted : action === 'cancel' && { color: '#b42318' }]}>{label}</Text>
                        <Copy small muted>{blocked || (action === 'window' && deadline && 'Cierra el ' + deadline) || description}</Copy>
                      </View>
                    </View>
                  </Button>
                  {operation === action && !busy && actions.error && <Notice error>{actions.error}</Notice>}
                </View>
              })}
            </ScrollView>
          </View>
        </View>)}
    </Modal>}
  </>
}

const styles = StyleSheet.create({
  action: { height: 'auto', minHeight: 62, width: '100%', paddingHorizontal: 0 },
  actionContent: { ...s.menuAction, width: '100%' },
  iconSlot: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
})
