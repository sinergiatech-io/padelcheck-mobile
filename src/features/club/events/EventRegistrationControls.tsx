import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ArrowBackIcon } from '@/components/icons/NavigationIcons'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Copy, EventIcon, Notice, s } from './EventShell'
import type { ClubEventDetail } from './event-model'
import { registrationDeadline, type useRegistrationActions, useRegistrationWindow } from './registration-window'

export function RegistrationDialog({ event, kind, actions, close }: {
  event: ClubEventDetail; kind: 'window' | 'close' | 'unpublish'; actions: ReturnType<typeof useRegistrationActions>; close: () => void
}) {
  const insets = useSafeAreaInsets()
  const editing = kind === 'window'
  const unpublish = kind === 'unpublish'
  const form = useRegistrationWindow(event)
  return unpublish ? <View className="flex-1 bg-[#f6f6f6]" style={{ paddingTop: insets.top, paddingBottom: insets.bottom }} accessibilityViewIsModal>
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
          {editing ? <RegistrationWindowFields form={form} disabled={actions.busy} /> : <Copy muted>Las parejas ya no podrán inscribirse. {event.registrationCloseMode === 'AUTOMATIC' && event.registrationCloseAt
          ? 'Si no la cerrás ahora, la inscripción cierra el ' + registrationDeadline(event.registrationCloseAt) + '.'
          : 'Podés gestionar las parejas inscriptas hasta generar zonas y cruces.'}</Copy>}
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
}

export function RegistrationWindowFields({ form, disabled = false }: {
  form: ReturnType<typeof useRegistrationWindow>; disabled?: boolean
}) {
  return <>
    <Copy small muted>Hora argentina · AAAA-MM-DD HH:MM</Copy>
    <Copy small muted>Inicio</Copy>
    <Input accessibilityLabel="Inicio" placeholder="AAAA-MM-DD HH:MM" value={form.start.replace('T', ' ')}
      editable={!disabled} onChangeText={value => form.setStart(value.replace(' ', 'T'))} />
    <Copy small muted>Cierre</Copy>
    <Input accessibilityLabel="Cierre" placeholder="AAAA-MM-DD HH:MM" value={form.end.replace('T', ' ')}
      editable={!disabled} onChangeText={value => form.setEnd(value.replace(' ', 'T'))} />
    <Copy small muted>Precio por persona (ARS)</Copy>
    <Input accessibilityLabel="Precio por persona" keyboardType="decimal-pad" value={form.fee} editable={!disabled} onChangeText={form.setFee} />
    <Copy small muted>Modo de cierre</Copy>
    <View style={s.row} accessibilityRole="radiogroup">
      {(['MANUAL', 'AUTOMATIC'] as const).map(mode => <Button key={mode} accessibilityRole="radio"
        accessibilityState={{ checked: mode === form.mode }} style={s.flex}
        variant={mode === form.mode ? 'primary' : 'secondary'} disabled={disabled}
        onPress={() => form.setMode(mode)}>{mode === 'MANUAL' ? 'Manual' : 'Por fecha'}</Button>)}
    </View>
    {form.mode === 'AUTOMATIC' && <Copy small muted>Al llegar la fecha, la inscripción se cierra automáticamente.</Copy>}
  </>
}
