import { rememberEnrollment, restoredEnrollment } from './tournament-enrollment'
import { useEffect, useRef, useState, type ElementRef } from 'react'
import { RegistrationMethod } from './RegistrationMethod'
import { router, useLocalSearchParams } from 'expo-router'
import { AccessibilityInfo, findNodeHandle, Keyboard, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native'
import { SvgXml } from 'react-native-svg'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { usePlayerRegistration, validateDraft, statusCopy, type Draft, type Proof } from './player-registration'
import { eyeXml, eyeOnXml } from './auth-icons'
import { chevronXml } from './register-icons'
import { useRegistrationLocation } from './use-registration-location'
import { nativePosition } from './native-location'
import { RegistrationLocationFields } from './RegistrationLocationFields'
import { Banner, Shell, fieldClass } from './RegisterShell'
export function PlayerRegisterScreen({ verification = false }: { verification?: boolean }) {
  const params = useLocalSearchParams<{ sessionId?: string; email?: string; token?: string; returnUrl?: string }>()
  const [initialProof] = useState<Proof | undefined>(() => verification ? { sessionId: params.sessionId ?? '', email: params.email ?? '', token: params.token ?? '' } : undefined)
  const registration = usePlayerRegistration(Platform.OS === 'ios' ? 'IOS' : 'ANDROID', initialProof)
  const { draft, updateField, errors, categories, catalogState, retryCatalog, stage, proof, busy, busyAction, notice, resent, action } = registration
  const [emailMethod, setEmailMethod] = useState(false)
  const geography = useRegistrationLocation(nativePosition, stage === 'form' && emailMethod)
  const [showPassword, setShowPassword] = useState(false)
  const scroll = useRef<ElementRef<typeof ScrollView>>(null)
  const scrollOffset = useRef(0)
  const focusedKey = useRef<keyof Draft | null>(null)
  const keyboardTop = useRef<number | null>(null)
  const headingRef = useRef<ElementRef<typeof Text>>(null)
  const inputs = useRef<Partial<Record<keyof Draft, ElementRef<typeof TextInput>>>>({})
  const revealFocused = () => {
    const input = focusedKey.current ? inputs.current[focusedKey.current] : undefined
    const scroller = scroll.current
    const limit = keyboardTop.current
    if (!input || !scroller || limit == null) return
    input.measureInWindow((_x, y, _width, height) => {
      const overflow = y + height + 12 - limit
      if (overflow > 0) scroller.scrollTo({ y: scrollOffset.current + overflow + 28, animated: true })
    })
  }
  useEffect(() => {
    if (!initialProof) void rememberEnrollment('signup', params.returnUrl ?? null)
  }, [initialProof, params.returnUrl])
  const login = async () => {
    const returnUrl = params.returnUrl ?? (initialProof ? await restoredEnrollment('signup') : null)
    router.replace({ pathname: '/login', params: returnUrl ? { returnUrl } : {} })
  }
  useEffect(() => {
    if (stage !== 'form') Keyboard.dismiss()
    const handle = findNodeHandle(headingRef.current)
    if (handle) AccessibilityInfo.setAccessibilityFocus(handle)
  }, [stage])
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (event) => {
      keyboardTop.current = event.endCoordinates.screenY
      setTimeout(revealFocused, 80)
    })
    const hide = Keyboard.addListener('keyboardDidHide', () => { keyboardTop.current = null })
    return () => { show.remove(); hide.remove() }
  }, [])
  const setField = updateField
  const submit = () => {
    const validLocation = geography.model.validate()
    const invalid = validateDraft(draft)
    const first = Object.keys(invalid)[0] as keyof Draft | undefined
    void action('start', geography.model.request())
    if (first) requestAnimationFrame(() => {
      inputs.current[first]?.focus()
      AccessibilityInfo.announceForAccessibility(invalid[first]!)
    })
    else if (!validLocation) {
      scroll.current?.scrollToEnd({ animated: true })
      AccessibilityInfo.announceForAccessibility('Elegí tu provincia y localidad.')
    }
  }
  const heading = (title: string, subtitle: string) => <View className="gap-[8px]"><Text ref={headingRef} accessibilityRole="header" className="font-inter-700 text-[20px] leading-[28px] text-[#120F18]">{title}</Text><Text className="font-sans text-[16px] leading-[24px] text-[#605E64]">{subtitle}</Text></View>
  const button = (label: string, onPress: () => void) => <Button accessibilityLabel={label} loading={busy || stage === 'verifying'} loadingLabel={`${label}…`} onPress={onPress} className={`h-[48px] rounded-[8px] disabled:opacity-100 ${busy ? 'bg-[#EEF0C1]' : 'bg-[#C9CF38]'}`}><Text className="font-inter-500 text-[14px] leading-[21px] text-[#120F18]">{label}</Text></Button>
  if (stage !== 'form') {
    const [title, subtitle, banner, detail, label, tone] = statusCopy[busyAction === 'complete' ? 'activating' : stage]
    return <Shell><ScrollView contentContainerStyle={{ flexGrow: 1, padding: 16, paddingTop: 24, gap: 16 }}>
      {heading(title, subtitle + (stage === 'pending' ? `${proof?.email}.` : ''))}
      <Banner title={notice ?? (resent ? "Email reenviado" : banner)} detail={notice ? "Intentá de nuevo." : resent ? "Revisá tu bandeja de entrada y la carpeta de spam." : detail} tone={notice ? "error" : resent ? "success" : tone} />
    </ScrollView><View className="gap-[8px] px-[16px] pb-[32px] pt-[16px]">
      {label ? button(notice ? "Reintentar" : label, () => {
        if (stage === 'active') login()
        else if (stage === 'invalid') { registration.reset(); router.replace('/register/player') }
        else void action(stage === 'verified' || stage === 'activationError' ? 'complete' : stage === 'verifyError' ? 'verify' : 'resend')
      }) : <Text accessibilityLiveRegion="polite" className="font-sans text-center text-[#605E64]">Verificando email…</Text>}
      {stage === 'pending' && <Button variant="ghost" onPress={login} className="h-[44px]">Iniciar sesión</Button>}
    </View></Shell>
  }
  if (!emailMethod) return <Shell identity><RegistrationMethod intent="PLAYER" returnPath={params.returnUrl} onEmail={() => setEmailMethod(true)} /></Shell>
  return <Shell><ScrollView ref={scroll} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets={false} onScroll={(event) => { scrollOffset.current = event.nativeEvent.contentOffset.y }} scrollEventThrottle={16} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 24, paddingBottom: 32, gap: 16 }}>
    {heading('Creá tu cuenta de jugador', 'Completá tus datos y elegí tu categoría para empezar.')}
    {notice && <Banner title={notice} detail="Intentá de nuevo." />}
    <View className="gap-[12px]">{(['firstName', 'lastName', 'email', 'password', 'gender', 'baseCategoryId'] as const).map(key => {
      const label = { firstName: 'Nombre', lastName: 'Apellido', email: 'Email', password: 'Contraseña', gender: 'Sexo', baseCategoryId: 'Categoría' }[key]
      return <View key={key} className="gap-[8px]"><Text className="font-inter-500 text-[14px] leading-[20px] text-[#120F18]">{label}<Text className="text-[#EF4444]">*</Text></Text>
        {key === 'gender' || key === 'baseCategoryId' ? <Select value={draft[key] || undefined} onValueChange={value => setField(key, value)}>
          <SelectTrigger disabled={busy || key === 'baseCategoryId' && catalogState !== 'ready'} accessibilityRole="button" accessibilityLabel={`${label}, obligatorio, ${key === 'gender' ? draft.gender === 'MALE' ? 'Caballeros' : draft.gender === 'FEMALE' ? 'Damas' : 'sin selección' : categories.find(category => category.id === draft.baseCategoryId)?.name ?? 'sin selección'}${errors[key] ? ', ' + errors[key] : ''}`} accessibilityState={{ disabled: busy || key === 'baseCategoryId' && catalogState !== 'ready' }} className={`${fieldClass} ${errors[key] ? 'border-[#EF4444]' : ''}`} indicator={<SvgXml xml={chevronXml} />}>
            <SelectValue className={`font-inter-500 text-[14px] leading-[20px] ${draft[key] ? 'text-[#120F18]' : 'text-[#605E64]'}`} placeholder={key === 'gender' ? 'Seleccioná tu sexo' : catalogState === 'loading' ? 'Cargando categorías…' : 'Seleccioná tu categoría'} />
          </SelectTrigger><SelectContent>{(key === 'gender' ? [{ id: 'MALE', name: 'Caballeros' }, { id: 'FEMALE', name: 'Damas' }] : categories).map(option => <SelectItem key={option.id} value={option.id}>{option.name}</SelectItem>)}</SelectContent>
        </Select> : <View className="relative"><TextInput ref={ref => { if (ref) inputs.current[key] = ref }} accessibilityLabel={`${label}, obligatorio${errors[key] ? ', ' + errors[key] : ''}`} editable={!busy}
          value={draft[key]} onChangeText={value => setField(key, value)} secureTextEntry={key === 'password' && !showPassword} autoCapitalize={key === 'email' || key === 'password' ? 'none' : 'words'} autoCorrect={false}
          autoComplete={{ firstName: 'given-name', lastName: 'family-name', email: 'email', password: 'new-password' }[key] as 'given-name' | 'family-name' | 'email' | 'new-password'}
          keyboardType={key === 'email' ? 'email-address' : 'default'} maxLength={key === 'firstName' || key === 'lastName' ? 100 : key === 'email' ? 255 : undefined}
          placeholder={{ firstName: 'Tu nombre', lastName: 'Tu apellido', email: 'nombre@correo.com', password: 'Creá una contraseña' }[key]} placeholderTextColor="#605E64"
          onFocus={() => { focusedKey.current = key; setTimeout(revealFocused, 80) }}
          className={`${fieldClass} ${errors[key] ? 'border-[#EF4444]' : ''} ${key === 'password' ? 'pr-[56px]' : ''}`} />
          {key === 'password' && <Pressable disabled={busy} accessibilityRole="button" accessibilityLabel={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} onPress={() => setShowPassword(value => !value)} className="absolute right-[8px] top-[4px] h-[48px] w-[40px] items-center justify-center"><SvgXml xml={showPassword ? eyeOnXml : eyeXml} width={24} height={24} /></Pressable>}
        </View>}
        {errors[key] && <Text accessibilityRole="alert" className="text-right font-inter-500 text-[14px] leading-[20px] text-[#AA3030]">{errors[key]}</Text>}
        {key === 'baseCategoryId' && catalogState === 'error' && <View><Text className="font-sans text-sm text-[#AA3030]">No pudimos cargar las categorías.</Text><Button variant="ghost" onPress={retryCatalog}>Reintentar</Button></View>}
      </View>
    })}
    <RegistrationLocationFields model={geography.model} state={geography.state} disabled={busy} />
    </View>
    <Text className="font-sans text-[16px] leading-[24px] text-[#605E64]">Vas a necesitar verificar tu email para activar tu cuenta.</Text>
    <View className="gap-[8px]">{button(notice ? 'Reintentar' : 'Crear cuenta', submit)}
      <View className="flex-row items-center justify-center gap-[8px]"><Text className="font-inter-500 text-[14px] text-[#605E64]">¿Ya tenés cuenta?</Text><Button variant="ghost" disabled={busy} onPress={login} className="h-[44px]">Iniciar sesión</Button></View>
    </View>
  </ScrollView></Shell>
}
