import { Banner, Shell } from './RegisterShell'
import { rememberEnrollment, restoredEnrollment } from './tournament-enrollment'
import { useEffect, useMemo, useRef, useState, type ElementRef } from 'react'
import { router, useLocalSearchParams } from 'expo-router'
import { AccessibilityInfo, findNodeHandle, Image, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { SvgXml } from 'react-native-svg'
import { Button } from '@/components/ui/button'
import { StartupReady } from '@/features/startup/StartupReady'
import { useRecovery } from './use-recovery'
import type { RecoveryPurpose } from './recovery-machine'
import { recoveryCopy } from './recovery-copy'
import { clearRecoveryLink, readRecoveryLink } from './recovery-link'
import { eyeXml, eyeOnXml } from './auth-icons'
import { recoveryCourtXml } from './recovery-assets'
import { successXml } from './register-icons'

export function PasswordRecoveryScreen({ reset = false, purpose = 'recovery' }: { reset?: boolean; purpose?: RecoveryPurpose }) {
  const { attempt } = useLocalSearchParams<{ attempt?: string }>()
  const route = purpose === 'invitation' ? '/activate-player' : '/reset-password'
  const link = useMemo(() => reset ? readRecoveryLink(route) : undefined, [attempt, reset, route])
  useEffect(() => { if (reset) clearRecoveryLink(route) }, [attempt, reset, route])
  return <RecoveryForm key={`${purpose}-${reset}-${link?.id ?? 0}`} purpose={purpose} token={reset ? link?.token ?? '' : undefined} />
}
function RecoveryForm({ token, purpose }: { token?: string; purpose: RecoveryPurpose }) {
  const invitation = purpose === 'invitation'
  const { machine, state, blocked } = useRecovery(Platform.OS === 'ios' ? 'IOS' : 'ANDROID', token, purpose)
  const copy = recoveryCopy(state, purpose)
  const insets = useSafeAreaInsets()
  const [keyboard, setKeyboard] = useState(false)
  const [visible, setVisible] = useState<Record<string, boolean>>({})
  const [showLocal, setShowLocal] = useState(false)
  const heading = useRef<ElementRef<typeof Text>>(null)
  const scroll = useRef<ElementRef<typeof ScrollView>>(null)
  const inputs = useRef<Partial<Record<string, ElementRef<typeof TextInput>>>>({})
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboard(true))
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboard(false))
    return () => { show.remove(); hide.remove() }
  }, [])
  useEffect(() => {
    Keyboard.dismiss()
    const handle = findNodeHandle(heading.current)
    if (handle) AccessibilityInfo.setAccessibilityFocus(handle)
    AccessibilityInfo.announceForAccessibility(copy.title)
  }, [state.stage, copy.title])
  useEffect(() => { if (state.notice) AccessibilityInfo.announceForAccessibility(state.notice) }, [state.notice])
  const leave = async (path: '/login' | '/forgot-password' | '/request-player-invitation') => {
    if (invitation && state.stage === 'password' && showLocal) { setShowLocal(false); return }
    machine.cancel()
    const enrollment = path === '/login' && !invitation ? await restoredEnrollment('recovery') : null
    if (enrollment) await rememberEnrollment('recovery', null)
    router.replace(enrollment ? { pathname: '/login', params: { returnUrl: enrollment } } : path)
  }
  const submit = async () => {
    if (state.stage === 'success') return leave('/login')
    if (state.stage === 'invalid') return leave(invitation ? '/request-player-invitation' : '/forgot-password')
    await machine.run()
    const invalid = Object.keys(machine.state.errors).find(key => machine.state.errors[key as keyof typeof machine.state.errors])
    if (invalid) inputs.current[invalid]?.focus()
  }
  const keys = state.stage === 'request' ? ['email'] as const : state.stage === 'password' ? ['password', 'confirmPassword'] as const : []
  const busyLabel = state.stage === 'request' ? 'Enviando…' : state.stage === 'password' ? 'Guardando…' : state.stage === 'cleanup' ? 'Cerrando sesión…' : 'Verificando enlace…'
  if (invitation && state.stage === 'invalid') return <Shell identity><ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 16, paddingTop: 32, paddingBottom: 24 }}>
    <Text accessibilityRole="header" className="font-inter-600 text-2xl leading-8 text-[#120F18]">Esta invitación no está disponible</Text>
    <Text className="mt-5 font-sans text-base leading-6 text-[#605E64]">El enlace no está disponible para activar tu cuenta.</Text>
    <View className="mt-5 rounded-lg border border-[#F5D58B] bg-[#FFF8E6] p-3"><Text className="font-inter-600 text-sm">Usá el mismo email</Text><Text className="mt-1 font-sans text-xs text-[#605E64]">Ingresá con el mismo email que compartiste con tu club.</Text></View>
    <View className="mt-auto gap-2 pt-8"><Button onPress={() => void leave('/login')} className="h-12 rounded-lg">Ir al acceso</Button><Button variant="secondary" onPress={() => void leave('/request-player-invitation')} className="h-12 rounded-lg">Solicitar otra invitación</Button></View>
  </ScrollView></Shell>
  if (invitation && state.stage === 'password' && !showLocal) return <Shell identity>
    <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 16, paddingTop: 32, paddingBottom: 24 }}>
      <Text accessibilityRole="header" className="font-inter-600 text-2xl leading-8 text-[#120F18]">Tu perfil ya está en PadelCheck</Text>
      <Text className="mt-5 font-sans text-base leading-6 text-[#605E64]">Tu club creó tu perfil para gestionar tu participación.</Text>
      <View className="mt-5"><Banner tone="info" icon={<SvgXml xml={'<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="m5 12 4 4L19 6" stroke="#3B82F6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'} />} title="Conservá tu recorrido" detail="Ingresá con Google usando el mismo email de la invitación para activar tu cuenta." /></View>
      <Text className="mt-5 font-sans text-base leading-6 text-[#605E64]">Si necesitamos verificar tu correo, te enviaremos un enlace. No es obligatorio crear una contraseña al activar con Google.</Text>
      <View className="mt-auto gap-2 pt-8">
        <Button onPress={() => router.push({ pathname: '/login', params: { fromInvitation: '1' } })} className="h-12 rounded-lg">Ir al acceso</Button>
        <Button variant="secondary" onPress={() => { machine.cancel(); if (router.canGoBack()) router.back(); else router.replace('/login') }} className="h-12 rounded-lg">Volver</Button>
        <Pressable accessibilityRole="button" onPress={() => setShowLocal(true)} className="min-h-[44px] items-center justify-center"><Text className="font-inter-500 text-sm underline">Continuar con contraseña</Text></Pressable>
      </View>
    </ScrollView>
  </Shell>
  return <StartupReady><KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 bg-[#120F18]" style={{ paddingTop: insets.top }}>
    <View style={{ height: keyboard ? 72 : 204, overflow: 'hidden' }}>
      <SvgXml xml={recoveryCourtXml} width="100%" height={228} />
      <Image source={require('../../../assets/auth/logo.png')} accessibilityLabel="Padel Check" resizeMode="contain" style={{ position: 'absolute', top: keyboard ? 8 : 51, left: '50%', marginLeft: keyboard ? -28 : -52, width: keyboard ? 56 : 104, height: keyboard ? 55 : 102.525 }} />
    </View>
    <View className="min-h-0 flex-1 overflow-hidden rounded-t-[24px] bg-[#FEFEFE]" style={{ paddingBottom: keyboard ? 0 : insets.bottom }}>
      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>
        <View className="gap-[20px] px-[16px] pb-[24px] pt-[32px]">
          <Text ref={heading} accessibilityRole="header" className="font-inter-600 text-[24px] leading-[32px] text-[#120F18]">{copy.title}</Text>
          {!!copy.detail && <Text className="font-sans text-[16px] leading-[24px] text-[#605E64]">{copy.detail}</Text>}
          {state.notice && <View accessibilityRole="alert" className="rounded-[8px] border border-[#FAC5C5] bg-[#FDECEC] p-[12px]"><Text className="font-inter-600 text-[14px] leading-[20px] text-[#120F18]">{state.notice}</Text><Text className="font-sans text-[12px] leading-[16px] text-[#605E64]">{state.retryAt > Date.now() ? 'Intentá de nuevo cuando termine el límite indicado por el servidor.' : state.stage === 'request' ? 'Intentá de nuevo en unos minutos.' : 'Intentá de nuevo.'}</Text></View>}
          {state.stage === 'success' && !invitation && <View accessibilityRole="alert" className="flex-row items-center gap-[12px] rounded-[8px] border border-[#BAEDCD] bg-[#E9F9EF] p-[12px]"><SvgXml xml={successXml} width={24} height={24} /><View className="flex-1"><Text className="font-inter-600 text-[14px] leading-[20px] text-[#120F18]">Dos formas de ingresar</Text><Text className="mt-[2px] font-sans text-[12px] leading-[16px] text-[#605E64]">Podés usar tu email y contraseña. Si vinculaste Google, también sigue disponible.</Text></View></View>}
          {keys.map(key => {
            const label = key === 'email' ? 'Email' : key === 'password' ? 'Nueva contraseña' : 'Confirmar contraseña'
            return <View key={key} className="gap-[8px]"><Text nativeID={`${key}-label`} className="font-inter-500 text-[14px] leading-[20px] text-[#120F18]">{label}</Text><View className="relative">
              <TextInput ref={ref => { if (ref) inputs.current[key] = ref }} value={state.fields[key]} onChangeText={value => machine.setField(key, value)} editable={!state.busy}
                accessibilityLabel={`${label}, obligatorio${state.errors[key] ? ', ' + state.errors[key] : ''}`} accessibilityLabelledBy={`${key}-label`}
                secureTextEntry={key !== 'email' && !visible[key]} autoCapitalize="none" autoCorrect={false} autoComplete={key === 'email' ? 'email' : 'new-password'}
                keyboardType={key === 'email' ? 'email-address' : 'default'} maxLength={key === 'email' ? 254 : undefined}
                placeholder={key === 'email' ? 'nombre@correo.com' : ''} placeholderTextColor="#605E64"
                onFocus={() => { if (key === 'confirmPassword') setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 150) }}
                className={`h-[56px] rounded-[8px] border bg-[#FEFEFE] px-[16px] font-inter-500 text-[14px] text-[#120F18] ${state.errors[key] ? 'border-[#EF4444]' : 'border-[#929195]'} ${key !== 'email' ? 'pr-[56px]' : ''}`} />
              {key !== 'email' && <Pressable accessibilityRole="button" accessibilityLabel={`${visible[key] ? 'Ocultar' : 'Mostrar'} ${label.toLowerCase()}`} onPress={() => setVisible(value => ({ ...value, [key]: !value[key] }))} className="absolute right-[4px] top-[4px] h-[48px] w-[48px] items-center justify-center"><SvgXml xml={visible[key] ? eyeOnXml : eyeXml} width={24} height={24} /></Pressable>}
            </View>{state.errors[key] && <Text accessibilityRole="alert" className="text-right font-inter-500 text-[14px] leading-[20px] text-[#AA3030]">{state.errors[key]}</Text>}</View>
          })}
          {copy.help && <Text className="font-sans text-[16px] leading-[24px] text-[#605E64]">{copy.help}</Text>}
          {state.busy && <Text accessibilityLiveRegion="polite" className="sr-only">{busyLabel}</Text>}
        </View>
        <View className="mt-auto gap-[8px] px-[16px] pb-[24px] pt-[16px]">
          {!!copy.action && <Button onPress={() => void submit()} disabled={blocked || state.stage === 'inspect'} loading={state.busy} loadingLabel={busyLabel} className="h-[48px] rounded-[8px]">{copy.action}</Button>}
          {state.stage !== 'success' && <Button variant="secondary" onPress={() => leave('/login')} className="h-[48px] rounded-[8px] border-[#929195]">Volver al acceso</Button>}
          {state.stage === 'request' && !invitation && <Button variant="secondary" onPress={() => leave('/request-player-invitation')} className="h-[48px] rounded-[8px] border-[#929195]">Solicitar invitación del club</Button>}
        </View>
      </ScrollView>
    </View>
  </KeyboardAvoidingView></StartupReady>
}
