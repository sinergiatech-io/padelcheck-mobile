import { router } from 'expo-router'
import { setStringAsync } from 'expo-clipboard'
import { useState } from 'react'
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ArrowBackIcon } from '@/components/icons/NavigationIcons'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Copy, EventIcon, Notice, s } from './EventShell'
import type { ClubEventDetail } from './event-model'
import { tournamentUrl } from '@/features/public-tournaments/api'
import { canEditEvent } from './event-model'
import { registrationLocal, type useRegistrationActions, useRegistrationWindow } from './registration-window'

export function EventRegistrationControls({ actions, event, blocked, edit, requestCancel, manage }: { actions: ReturnType<typeof useRegistrationActions>; event: ClubEventDetail; blocked: boolean; edit: () => void; requestCancel: () => void; manage: () => void }) {
  const [operation, setOperation] = useState<'open' | 'publish' | null>(null)
  function publish() { setOperation('publish'); void actions.apply('publish') }
  function openRegistration() { setOperation('open'); void actions.apply('open') }
  const [clipboard, setClipboard] = useState<'copied' | 'failed' | null>(null)
  const editable = canEditEvent(event.status)
  const visible = event.status !== 'DRAFT' && event.status !== 'CANCELLED'
  const disabled = blocked || actions.busy
  const [dialog, setDialog] = useState<'window' | 'close' | 'unpublish' | null>(null)
  const open = event.status === 'INSCRIPTION_OPEN'
  const deadline = registrationLocal(event.registrationCloseAt).replace('T', ' ')
  function show(next: typeof dialog) {
    actions.clearError()
    setDialog(next)
  }

  async function copy() {
    try {
      if (!await setStringAsync(tournamentUrl(event.id))) throw new Error('Clipboard unavailable')
      setClipboard('copied')
    } catch {
      setClipboard('failed')
    }
  }

  return <>
    {event.status === 'PUBLISHED' && <Notice success>Tu torneo ya es público. Los cambios guardados se ven en la página pública.</Notice>}
    {event.status === 'DRAFT' && <Button style={s.button} disabled={blocked || (actions.busy && operation !== 'publish') || event.divisionCount === 0}
      loading={actions.busy && operation === 'publish'} loadingLabel="Publicando" onPress={() => publish()}>Publicar</Button>}
    {(open || editable) && <View style={s.hubGap}>
      {open && <Button style={s.button} onPress={manage}>Gestionar inscripciones</Button>}
      {open ? <Button variant="secondary" style={s.soft} disabled={disabled} onPress={() => show('close')}>Cerrar inscripción</Button> :
        <Button variant={event.status === 'DRAFT' ? 'secondary' : 'primary'} style={event.status === 'DRAFT' ? s.soft : s.button} loading={actions.busy && !dialog && operation === 'open'} loadingLabel="Abriendo inscripción"
          disabled={blocked || (actions.busy && operation !== 'open') || event.divisionCount === 0} onPress={openRegistration}>Abrir inscripción</Button>}
      {!open && event.divisionCount === 0 && <Copy small muted>Agregá al menos una categoría para abrir.</Copy>}
      <Button variant="secondary" style={s.soft} disabled={disabled} onPress={() => show('window')}>
        {event.registrationOpenAt ? 'Editar ventana' : 'Configurar ventana'}
      </Button>
      {open && event.registrationCloseMode === 'AUTOMATIC' && deadline &&
        <Copy small muted>Cierre automático el {deadline} (hora argentina).</Copy>}
    </View>}
    {visible && <View style={s.hubGap}>
      <Button variant="secondary" style={s.soft} disabled={disabled} onPress={() => void copy()}>Copiar enlace</Button>
      <Button variant="ghost" disabled={disabled} onPress={() => router.push({ pathname: '/tournaments/[eventId]', params: { eventId: event.id } })}>Ver página pública</Button>
      {event.status === 'PUBLISHED' && <Button variant="ghost" disabled={disabled} onPress={() => show('unpublish')}>Volver a borrador</Button>}
      {clipboard && <Notice error={clipboard === 'failed'}>{clipboard === 'copied' ? 'Enlace copiado' : 'No pudimos copiar el enlace. Volvé a intentar.'}</Notice>}
    </View>}
    {editable && <View style={s.row}>
      <Button variant="secondary" style={[s.soft, s.flex]} disabled={disabled} onPress={edit}>Editar evento</Button>
      {event.status === 'DRAFT' && <Button variant="destructive" style={s.flex} disabled={disabled} onPress={requestCancel}>Cancelar evento</Button>}
    </View>}
    {!dialog && actions.error && <Notice error>{actions.error}</Notice>}
    {dialog && <RegistrationDialog event={event} kind={dialog} actions={actions} close={() => show(null)} />}
  </>
}

function RegistrationDialog({ event, kind, actions, close }: {
  event: ClubEventDetail; kind: 'window' | 'close' | 'unpublish'; actions: ReturnType<typeof useRegistrationActions>; close: () => void
}) {
  const insets = useSafeAreaInsets()
  const editing = kind === 'window'
  const unpublish = kind === 'unpublish'
  const form = useRegistrationWindow(event)
  return <Modal transparent animationType="fade" onRequestClose={() => { if (!actions.busy) close() }}>
    {unpublish ? <View className="flex-1 bg-[#f6f6f6]" style={{ paddingTop: insets.top, paddingBottom: insets.bottom }} accessibilityViewIsModal>
      <View className="min-h-14 flex-row items-center gap-2 bg-[#120f18] px-4">
        <Pressable accessibilityRole="button" accessibilityLabel="Volver" disabled={actions.busy} onPress={close} className="size-11 items-center justify-center">
          <ArrowBackIcon />
        </Pressable>
        <Text accessibilityRole="header" className="flex-1 font-inter-700 text-xl text-white">{event.name}</Text>
      </View>
      <ScrollView contentContainerClassName="gap-4 p-4">
        <Text accessibilityRole="header" className="font-inter-600 text-2xl">¿Volver a borrador?</Text>
        <Notice>El torneo dejará de ser público. Saldrá de los listados y su enlace dejará de mostrarlo. Podrás publicarlo de nuevo.</Notice>
        {actions.error && <Notice error>{actions.error}</Notice>}
        <Button style={s.button} loading={actions.busy} loadingLabel="Volviendo a borrador" onPress={async () => {
          if (await actions.apply('unpublish')) close()
        }}>Volver a borrador</Button>
        <Button variant="ghost" disabled={actions.busy} onPress={close}>Cancelar</Button>
      </ScrollView>
    </View> : <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[s.overlay, {
      paddingTop: Math.max(insets.top, 12), paddingBottom: Math.max(insets.bottom, 12),
    }]}>
      <View style={s.dialog} className="shrink" accessibilityViewIsModal>
        <View style={s.dialogHeader}>
          <Copy strong>{editing ? 'Ventana de inscripción' : '¿Cerrar la inscripción?'}</Copy>
          <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" disabled={actions.busy} onPress={close}><EventIcon name="modalClose" /></Pressable>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.dialogContent}>
          {editing ? <>
            <Copy small muted>Hora argentina · AAAA-MM-DD HH:MM</Copy>
            <Copy small muted>Inicio</Copy>
            <Input accessibilityLabel="Inicio" placeholder="AAAA-MM-DD HH:MM" value={form.start.replace('T', ' ')}
              editable={!actions.busy} onChangeText={value => form.setStart(value.replace(' ', 'T'))} />
            <Copy small muted>Cierre</Copy>
            <Input accessibilityLabel="Cierre" placeholder="AAAA-MM-DD HH:MM" value={form.end.replace('T', ' ')}
              editable={!actions.busy} onChangeText={value => form.setEnd(value.replace(' ', 'T'))} />
            <Copy small muted>Precio por pareja (ARS)</Copy>
            <Input accessibilityLabel="Precio por pareja" keyboardType="decimal-pad" value={form.fee} editable={!actions.busy} onChangeText={form.setFee} />
            <Copy small muted>Modo de cierre</Copy>
            <View style={s.row} accessibilityRole="radiogroup">
              {(['MANUAL', 'AUTOMATIC'] as const).map(mode => <Button key={mode} accessibilityRole="radio"
                accessibilityState={{ checked: mode === form.mode }} style={s.flex}
                variant={mode === form.mode ? 'primary' : 'secondary'} disabled={actions.busy}
                onPress={() => form.setMode(mode)}>{mode === 'MANUAL' ? 'Manual' : 'Por fecha'}</Button>)}
            </View>
            {form.mode === 'AUTOMATIC' && <Copy small muted>Al llegar la fecha, la inscripción se cierra automáticamente.</Copy>}
          </> : <Copy muted>Las parejas se conservan. Podés gestionarlas hasta generar zonas.</Copy>}
          {actions.error && <Notice error>{actions.error}</Notice>}
          <View style={s.row}>
            <Button variant="secondary" style={[s.soft, s.flex]} disabled={actions.busy} onPress={close}>Cancelar</Button>
            <Button style={[s.button, s.flex]} disabled={editing && !form.window} loading={actions.busy}
              loadingLabel={editing ? 'Guardando' : 'Cerrando inscripción'} onPress={async () => {
                const change = editing ? form.window : 'close'
                if (change && await actions.apply(change)) close()
              }}>{editing ? 'Guardar' : 'Cerrar inscripción'}</Button>
          </View>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>}
  </Modal>
}
