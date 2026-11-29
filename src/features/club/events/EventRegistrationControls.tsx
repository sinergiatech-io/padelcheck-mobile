import { useState } from 'react'
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Copy, EventIcon, Notice, s } from './EventShell'
import type { ClubEventDetail } from './event-model'
import { registrationLocal, useRegistrationActions, useRegistrationWindow } from './registration-window'

export function EventRegistrationControls({ clubId, event, manage }: { clubId: string; event: ClubEventDetail; manage: () => void }) {
  const actions = useRegistrationActions(clubId, event.id)
  const [dialog, setDialog] = useState<'window' | 'close' | null>(null)
  const open = event.status === 'INSCRIPTION_OPEN'
  const deadline = registrationLocal(event.registrationCloseAt).replace('T', ' ')
  function show(next: typeof dialog) {
    actions.clearError()
    setDialog(next)
  }

  return <>
    {(open || event.status === 'DRAFT') && <View style={s.hubGap}>
      {open && <Button style={s.button} onPress={manage}>Gestionar inscripciones</Button>}
      {open ? <Button variant="secondary" style={s.soft} disabled={actions.busy} onPress={() => show('close')}>Cerrar inscripción</Button> :
        <Button style={s.button} loading={actions.busy && !dialog} loadingLabel="Abriendo inscripción"
          disabled={event.divisionCount === 0} onPress={() => void actions.apply('open')}>Abrir inscripción</Button>}
      {!open && event.divisionCount === 0 && <Copy small muted>Agregá al menos una categoría para abrir.</Copy>}
      <Button variant="secondary" style={s.soft} disabled={actions.busy} onPress={() => show('window')}>
        {event.registrationOpenAt ? 'Editar ventana' : 'Configurar ventana'}
      </Button>
      {open && event.registrationCloseMode === 'AUTOMATIC' && deadline &&
        <Copy small muted>Cierre automático el {deadline} (hora argentina).</Copy>}
    </View>}
    {!dialog && actions.error && <Notice error>{actions.error}</Notice>}
    {dialog && <RegistrationDialog event={event} editing={dialog === 'window'} actions={actions} close={() => show(null)} />}
  </>
}

function RegistrationDialog({ event, editing, actions, close }: {
  event: ClubEventDetail; editing: boolean; actions: ReturnType<typeof useRegistrationActions>; close: () => void
}) {
  const insets = useSafeAreaInsets()
  const form = useRegistrationWindow(event)
  return <Modal transparent animationType="fade" onRequestClose={() => { if (!actions.busy) close() }}>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[s.overlay, {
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
    </KeyboardAvoidingView>
  </Modal>
}
