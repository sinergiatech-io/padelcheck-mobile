import { createContext, useContext } from 'react'
import { InvitationActivationResult, InvitationAccountUnavailable } from './InvitationActivationResult'

import { router } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Image, Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native'
import { SvgXml } from 'react-native-svg'
import { GoogleIdentityScreen } from './GoogleIdentityScreen'
import { googleRestartPath, rememberGoogleRestart } from './google-restart'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/context/AuthContext'
import { fetchCurrentUser } from './api/me'
import { accessChoices } from './access-destination'
import type { AuthPrincipal } from '@/types/auth'
import { API_BASE } from '@/lib/constants'
import { ApiError, createApiClient } from '@/lib/http-client'
import { parseCatalog, type Category } from '@/features/club/category-policy/category-policy'
import { rememberGoogleClubDraft } from '@/features/club-onboarding/google-club-draft'
import {
  addAccountActivity, confirmGoogleEmail, exchangeGoogleIdentity, resolveGoogleContinuation,
  type AccessActivity, type GoogleAuthResponse,
} from './api/google'
import { clubXml, googleLabelXml, personXml } from './auth-icons'
import { Banner, Shell } from './RegisterShell'
import { ClubContinuation } from './ClubContinuation'
import { SearchPicker } from './SearchPicker'
import { currentSessionGeneration } from './session-generation'
import { GoogleEntryStatus } from './GoogleEntryStatus'

const mark = require('../../../assets/auth/google-g.png')
const InvitationRetry = createContext<(() => void) | undefined>(undefined)
const publicClient = createApiClient({ baseUrl: API_BASE, getToken: () => null })

export function GoogleEntry({ intent, returnPath, disabled = false, fromInvitation = false }: {
  intent?: AccessActivity; returnPath?: string | null; disabled?: boolean; fromInvitation?: boolean
}) {
  const [launching, setLaunching] = useState(false)
  const [entryStatus, setEntryStatus] = useState<'opening' | 'network' | 'incomplete'>()
  const attempt = useRef(0)
  const [openJourney, setOpenJourney] = useState(false)
  const credential = useRef<string | undefined>(undefined)
  const backToReview = useRef<(() => void) | undefined>(undefined)
  const active = useRef(false)
  const mounted = useRef(true)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID
  const available = !!webClientId && (Platform.OS === 'android' || Platform.OS === 'ios' && !!iosClientId)
  const open = async () => {
    if (!webClientId || active.current || !available) return
    active.current = true
    const currentAttempt = ++attempt.current
    setLaunching(true)
    setEntryStatus('opening')
    try {
      const { GoogleOneTapSignIn, isSuccessResponse, isCancelledResponse } = await import('react-native-nitro-google-signin')
      GoogleOneTapSignIn.configure({ webClientId, iosClientId, offlineAccess: false, autoSelectOnSignIn: false })
      if (Platform.OS === 'android') await GoogleOneTapSignIn.checkPlayServices()
      const response = await GoogleOneTapSignIn.presentExplicitSignIn()
      if (!mounted.current || currentAttempt !== attempt.current) return
      if (isCancelledResponse(response)) { setEntryStatus(undefined); return }
      if (!isSuccessResponse(response) || !response.data.idToken) { setEntryStatus('incomplete'); return }
      credential.current = response.data.idToken
      setEntryStatus(undefined)
      setOpenJourney(true)
      void rememberGoogleRestart(intent, returnPath)
    } catch {
      if (mounted.current && currentAttempt === attempt.current) setEntryStatus('network')
    } finally {
      active.current = false
      if (mounted.current) setLaunching(false)
    }
  }
  return <InvitationRetry.Provider value={fromInvitation ? () => { setOpenJourney(false); void open() } : undefined}><View className="gap-2">
    <Pressable accessibilityRole="button" accessibilityLabel="Continuar con Google"
      accessibilityState={{ busy: launching, disabled: disabled || launching || !available }}
      disabled={disabled || launching || !available} onPress={() => void open()}
      className={'h-12 flex-row items-center justify-center rounded-lg border border-[#747775] bg-white '
        + (Platform.OS === 'ios' ? 'gap-3 px-4' : 'gap-2.5 px-3')}>
      {launching ? <Text className="font-inter-500 text-sm">Abriendo Google…</Text> : <>
        <Image source={mark} style={{ width: 20, height: 20 }} resizeMode="contain" accessible={false} />
        <SvgXml xml={googleLabelXml} width={143} height={14} />
      </>}
    </Pressable>
    {entryStatus && <Modal visible animationType="none" onRequestClose={() => { attempt.current++; setEntryStatus(undefined) }}><GoogleEntryStatus status={entryStatus} close={() => { attempt.current++; setEntryStatus(undefined) }} retry={() => { setEntryStatus(undefined); void open() }} /></Modal>}
    {openJourney && <Modal visible animationType="none" onRequestClose={() => {
      if (backToReview.current) backToReview.current()
      else setOpenJourney(false)
    }}>
      <GoogleJourney takeCredential={() => {
        const token = credential.current
        credential.current = undefined
        return token
      }} intent={intent} returnPath={returnPath} close={() => setOpenJourney(false)} onRetry={() => void open()} backToReview={backToReview} />
    </Modal>}
  </View></InvitationRetry.Provider>
}

type Action = { label: string; run: () => void }

export function GoogleJourney({ takeCredential, emailProof, intent, returnPath, close, addActivity, backToReview, onRetry }: {
  takeCredential?: () => string | undefined; emailProof?: string; intent?: AccessActivity; returnPath?: string | null
  close: () => void; addActivity?: AccessActivity; onRetry?: () => void
  backToReview?: { current: (() => void) | undefined }
}) {
  const { login, entryPath, user } = useAuth()
  const pendingPlayerProfile = addActivity === 'PLAYER' ? user?.pendingPlayerProfile : undefined
  const [response, setResponse] = useState<GoogleAuthResponse>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [errorCode, setErrorCode] = useState<string>()
  const [success, setSuccess] = useState<string>()
  const [gender, setGender] = useState<'MALE' | 'FEMALE' | 'OTHER' | undefined>(pendingPlayerProfile?.gender ?? undefined)
  const [category, setCategory] = useState<string | undefined>(pendingPlayerProfile?.baseCategoryId ?? undefined)
  const [showPlayerFields, setShowPlayerFields] = useState(false)
  const [activityConfirmed, setActivityConfirmed] = useState(false)
  const [existing, setExisting] = useState<AuthPrincipal>()
  const existingGeneration = useRef<number | undefined>(undefined)
  const { retryValidation } = useAuth()
  const [categories, setCategories] = useState<Category[]>([])
  const [catalogError, setCatalogError] = useState(false)
  const active = useRef<AbortController | undefined>(undefined)
  const retryInvitation = useContext(InvitationRetry)
  const [showActivation, setShowActivation] = useState(false)
  const initialized = useRef(false)
  const resultGeneration = useRef<number | undefined>(undefined)
  const lastEmailProof = useRef<string | undefined>(undefined)
  const [operation, setOperation] = useState<'link' | 'send' | 'verify'>()
  const retry = useRef<(() => void) | undefined>(undefined)
  const continuation = !success && response?.outcome === 'CONTINUATION' ? response.continuation : undefined
  const profile = continuation?.purpose === 'COMPLETE_PLAYER_PROFILE' ? continuation : undefined
  const reviewProfile = !!profile && !showPlayerFields
  const playerName = [profile?.progress.givenName, profile?.progress.familyName].filter(Boolean).join(' ')
  useEffect(() => () => active.current?.abort(), [])
  useEffect(() => {
    if (!backToReview || !profile || !showPlayerFields) return
    backToReview.current = () => { if (!busy) setShowPlayerFields(false) }
    return () => { backToReview.current = undefined }
  }, [backToReview, busy, profile, showPlayerFields])

  const proceed = async (result: GoogleAuthResponse, confirmedClub = false) => {
    if (resultGeneration.current !== currentSessionGeneration()) {
      setResponse(undefined)
      setSuccess(undefined)
      setError("Tu sesión cambió. Volvé al acceso para continuar.")
      return
    }
    if (result.outcome === 'SESSION') {
      if (await login(result.accessToken, result.context, result.expiresIn)) {
        close()
        router.replace(entryPath(result.context, result.returnPath))
      }
    } else if (result.continuation.purpose === 'COMPLETE_CLUB_ONBOARDING') {
      if (!confirmedClub) { setResponse(result); setSuccess(undefined); return }
      const { token, expiresIn, progress } = result.continuation
      if (!progress.onboardingSessionId) throw new Error('Missing club onboarding draft')
      await rememberGoogleClubDraft(progress.onboardingSessionId, token, expiresIn)
      close()
      router.replace('/register/club')
    } else {
      setResponse(result)
      setSuccess(undefined)
    }
  }

  const run = (invoke: (signal: AbortSignal) => Promise<GoogleAuthResponse>, label?: string, op?: 'link' | 'send' | 'verify') => {
    if (active.current) return
    const controller = new AbortController()
    const generation = currentSessionGeneration()
    active.current = controller
    retry.current = () => run(invoke, label, op)
    setOperation(op)
    setErrorCode(undefined)
    setBusy(true)
    setError(undefined)
    setErrorCode(undefined)
    void invoke(controller.signal).then(async value => {
      if (controller.signal.aborted || generation !== currentSessionGeneration()) return
      resultGeneration.current = generation
      const title = label ?? (value.identityChange === 'GOOGLE_LINKED' ? 'Cuenta vinculada'
        : value.identityChange === 'ACCOUNT_ACTIVATED' ? 'Cuenta activada' : undefined)
      if (title) { setSuccess(title); setResponse(value) }
      else await proceed(value)
    }).catch(reason => {
      if (controller.signal.aborted || generation !== currentSessionGeneration()) return
      const code = reason instanceof ApiError ? reason.code : undefined
      setErrorCode(code)
      setError(code === 'AUTH_ACCOUNT_BLOCKED' ? 'Tu cuenta está bloqueada.'
        : code === 'AUTH_EMAIL_OWNERSHIP_EXPIRED' ? 'El enlace venció. Volvé al acceso para solicitar otro.'
        : code === 'AUTH_EMAIL_OWNERSHIP_USED' ? 'El enlace ya se usó. Volvé al acceso para continuar.'
        : code === 'AUTH_EMAIL_OWNERSHIP_INVALID' ? 'El enlace de verificación no es válido.'
        : code === 'AUTH_CONTINUATION_INVALID' || code === 'AUTH_GOOGLE_INVALID_TOKEN' ? 'Tu acceso venció. Volvé a iniciar sesión.'
        : 'No pudimos continuar. Intentá de nuevo.')
    }).finally(() => {
      if (active.current === controller) {
        active.current = undefined
        if (!controller.signal.aborted) setBusy(false)
      }
    })
  }
  useEffect(() => {
    let cancelled = false
    queueMicrotask(() => {
      if (cancelled || initialized.current) return
      const credential = takeCredential?.()
      if (!credential) return
      initialized.current = true
      run(signal => exchangeGoogleIdentity({ idToken: credential, intent, returnPath: returnPath ?? undefined },
        Platform.OS === 'ios' ? 'IOS' : 'ANDROID', signal))
    })
    return () => { cancelled = true }
  // Run the provider exchange once per mounted attempt.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [takeCredential])

  useEffect(() => {
    if (!emailProof) return
    let cancelled = false
    queueMicrotask(() => {
      if (cancelled || lastEmailProof.current === emailProof) return
      lastEmailProof.current = emailProof
      run(signal => confirmGoogleEmail(emailProof, signal), "Email confirmado", 'verify')
    })
    return () => { cancelled = true }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [emailProof])

  const needsCatalog = addActivity === 'PLAYER' && !pendingPlayerProfile?.baseCategoryId || !!profile && showPlayerFields && !profile.progress.baseCategoryId
  const [catalogAttempt, setCatalogAttempt] = useState(0)
  useEffect(() => {
    if (!needsCatalog || addActivity === 'PLAYER' && !activityConfirmed && !profile) return
    const controller = new AbortController()
    void publicClient.get<unknown>('/categories', { signal: controller.signal }).then(value => {
      const items = parseCatalog(value)
      if (!items?.length) throw new Error('Unavailable categories')
      if (!controller.signal.aborted) setCategories(items)
    }).catch(() => { if (!controller.signal.aborted) setCatalogError(true) })
    return () => controller.abort()
  }, [needsCatalog, catalogAttempt, addActivity, activityConfirmed, profile])

  const resolveIdentity = (request: Parameters<typeof resolveGoogleContinuation>[1]) => {
    if (continuation) run(signal => resolveGoogleContinuation(continuation.token, request, signal), undefined, request.action === 'LINK_GOOGLE_ACCOUNT' ? 'link' : request.action === 'SEND_EMAIL_OWNERSHIP' ? 'send' : undefined)
  }
  const identityStatus = errorCode === 'AUTH_ACCOUNT_BLOCKED' || errorCode === 'AUTH_ACCOUNT_UNAVAILABLE' ? undefined
    : emailProof !== undefined && !emailProof ? 'verifyInvalid'
    : errorCode === 'AUTH_LINK_EMAIL_MISMATCH' ? 'different'
    : operation === 'verify' && error ? errorCode === 'AUTH_EMAIL_OWNERSHIP_EXPIRED' ? 'verifyExpired'
      : errorCode === 'AUTH_EMAIL_OWNERSHIP_USED' ? 'verifyUsed'
      : errorCode === 'AUTH_EMAIL_OWNERSHIP_INVALID' ? 'verifyInvalid' : 'verifyTransient'
    : operation === 'verify' && busy ? 'verifyProgress'
    : operation === 'verify' && success ? 'verifySuccess'
    : operation === 'link' && busy ? 'linking'
    : operation === 'link' && error ? errorCode === 'AUTH_CONTINUATION_INVALID' ? 'verifyExpired' : 'linkerror'
    : success === 'Cuenta vinculada' ? 'linked'
    : operation === 'send' && busy ? 'verifySending'
    : operation === 'send' && error ? errorCode === 'AUTH_CONTINUATION_INVALID' ? 'verifyExpired' : 'verifyError'
    : continuation?.purpose === 'LINK_GOOGLE_ACCOUNT' ? 'link'
    : continuation?.purpose === 'EMAIL_VERIFICATION_REQUIRED' ? continuation.progress.allowedActions.includes('CONFIRM_EMAIL_OWNERSHIP') ? 'verifyWait' : 'external'
    : undefined
  if (identityStatus) return <GoogleIdentityScreen status={identityStatus} email={continuation?.progress.emailHint}
    onClose={close} onPrimary={() => {
      if (identityStatus === 'link') resolveIdentity({ action: 'LINK_GOOGLE_ACCOUNT' })
      else if (identityStatus === 'external' || identityStatus === 'verifyWait') resolveIdentity({ action: 'SEND_EMAIL_OWNERSHIP' })
      else if (identityStatus === 'linkerror' || identityStatus === 'verifyError' || identityStatus === 'verifyTransient') retry.current?.()
      else if (identityStatus === 'verifyInvalid' || identityStatus === 'verifyExpired') void googleRestartPath().then(path => { close(); router.replace(path) })
      else if (response && identityStatus === 'verifySuccess' && response.identityChange === 'ACCOUNT_ACTIVATED') { setOperation(undefined); setSuccess('Cuenta activada') }
      else if (response) void proceed(response).catch(() => setError('No pudimos guardar tus datos para continuar.'))
    }} />

  if (retryInvitation && busy && !response) return <Shell identity><ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 16, paddingTop: 32, paddingBottom: 24 }}><Text accessibilityRole="header" className="font-inter-600 text-2xl leading-8">Estamos validando tu acceso…</Text><View className="mt-5"><Banner tone="info" title="Validando tu identidad" detail="Esperá mientras comprobamos tu acceso y tu invitación." /></View></ScrollView></Shell>
  if (retryInvitation && error && !response && errorCode !== 'AUTH_ACCOUNT_BLOCKED' && errorCode !== 'AUTH_ACCOUNT_UNAVAILABLE') return <Shell identity><ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 16, paddingTop: 32, paddingBottom: 24 }}><Text accessibilityRole="header" className="font-inter-600 text-2xl leading-8">No pudimos activar tu cuenta</Text><View className="mt-5"><Banner title="Intentá nuevamente" detail={error} /></View><View className="mt-auto gap-2 pt-8"><Button onPress={retryInvitation} className="h-12 rounded-lg">Reintentar</Button><Button variant="secondary" onPress={close} className="h-12 rounded-lg">Volver al acceso</Button></View></ScrollView></Shell>
  let title = success ?? (addActivity === 'PLAYER' ? 'Creá tu perfil de jugador' : addActivity === 'CLUB' ? 'Registrar mi club'
    : busy || takeCredential ? 'Validando tu acceso' : emailProof ? 'Verificando tu email' : 'Enlace no disponible')
  if ((showActivation || success === 'Cuenta activada') && response?.identityChange === 'ACCOUNT_ACTIVATED') return <InvitationActivationResult onContinue={() => {
    void proceed(response).catch(() => setError('No pudimos guardar tus datos para continuar.'))
  }} />
  if (errorCode === 'AUTH_ACCOUNT_BLOCKED' || errorCode === 'AUTH_ACCOUNT_UNAVAILABLE') return <InvitationAccountUnavailable onClose={close} />

  let detail: string | undefined
  let action: Action | undefined
  const addClub = (signal: AbortSignal) => {
    const generation = currentSessionGeneration()
    return addAccountActivity({ activity: 'CLUB' }, signal).catch(async reason => {
    if (reason instanceof ApiError && reason.code === 'AUTH_ACTIVITY_CONFLICT') {
      const principal = await fetchCurrentUser()
      if (!signal.aborted && generation === currentSessionGeneration() && accessChoices(principal.accessContexts).filter(choice => choice.activity === 'CLUB').length === 1) { existingGeneration.current = generation; setExisting(principal) }
    }
    throw reason
    })
  }
  if (existing) return <Shell identity><ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 16, paddingTop: 28, paddingBottom: 24 }}>
    <Text accessibilityRole="header" className="font-inter-600 text-2xl leading-8 text-[#120F18]">Ya administrás un club</Text>
    <View className="mt-5"><Banner tone="info" title="Un club por cuenta" detail="Ingresá a la administración de tu club existente para continuar." /></View>
    <Text className="mt-5 font-sans text-base leading-6 text-[#605E64]">Tu perfil de jugador sigue disponible. No creamos otro club.</Text>
    <View className="mt-auto gap-2 pt-8"><Button className="h-12 rounded-lg" onPress={() => { void (async () => { if (existingGeneration.current !== currentSessionGeneration()) { close(); return }; const club = (existing.accessContexts ?? []).filter(context => context.activity === 'CLUB'); const path = entryPath({ ...existing, accessContexts: club }); await retryValidation(); close(); router.replace(path) })() }}><Text className="font-inter-500">Administrar mi club</Text></Button>
      <Button variant="secondary" className="h-12 rounded-lg" onPress={close}><Text className="font-inter-500">Como jugador</Text></Button></View>
  </ScrollView></Shell>

  if (addActivity && !activityConfirmed) {
    const club = addActivity === 'CLUB'
    return <Shell identity><ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 16, paddingTop: 28, paddingBottom: 24 }}>
      <Text accessibilityRole="header" className="font-inter-600 text-2xl leading-8 text-[#120F18]">{club ? 'Registrá tu club con tu cuenta' : 'Sumá tu perfil de jugador'}</Text>
      <Text className="mt-5 font-sans text-base leading-6 text-[#605E64]">{club ? 'Podés jugar torneos y administrar un club con el mismo email.' : 'Seguí administrando tu club y empezá a jugar torneos con la misma cuenta.'}</Text>
      <View className="mt-5"><Banner tone="info" title={club ? 'Tu perfil de jugador se conserva' : 'Tu club sigue como está'} detail={club ? 'Vas a completar club, plan y sede/canchas. Podés administrar un club.' : 'Completá únicamente los datos deportivos que faltan. Tu historial y permisos se conservan.'} /></View>
      <Text className="mt-5 font-sans text-base leading-6 text-[#605E64]">Disponible también si ingresaste con email y contraseña.</Text>
      <View className="mt-auto gap-2 pt-8"><Button onPress={() => { setActivityConfirmed(true); if (club) run(addClub) }} className="h-12 rounded-lg"><Text className="font-inter-500">{club ? 'Registrar mi club' : 'Completar perfil de jugador'}</Text></Button>
        <Button variant="secondary" onPress={close} className="h-12 rounded-lg"><Text className="font-inter-500">{club ? 'Volver como jugador' : 'Volver a mi club'}</Text></Button></View>
    </ScrollView></Shell>
  }


  if (continuation?.purpose === 'COMPLETE_CLUB_ONBOARDING' && continuation.progress.onboardingSessionId && response) {
    return <ClubContinuation error={error} sessionId={continuation.progress.onboardingSessionId} token={continuation.token} onContinue={() => { void proceed(response, true).catch(() => setError('No pudimos guardar tus datos para continuar.')) }} onClose={close} />
  }

  const resolve = (request: Parameters<typeof resolveGoogleContinuation>[1]) => {
    if (continuation) run(signal => resolveGoogleContinuation(continuation.token, request, signal), undefined, request.action === 'LINK_GOOGLE_ACCOUNT' ? 'link' : request.action === 'SEND_EMAIL_OWNERSHIP' ? 'send' : undefined)
  }
  if (addActivity === 'CLUB' && activityConfirmed) action = { label: 'Registrar mi club', run: () => run(addClub) }
  if (addActivity === 'PLAYER' && activityConfirmed && gender && category) action = { label: 'Continuar', run: () =>
    run(signal => addAccountActivity({ activity: 'PLAYER', gender, baseCategoryId: category }, signal)) }
  if (success && response) action = { label: 'Continuar', run: () => {
    if (response.identityChange === 'ACCOUNT_ACTIVATED') setShowActivation(true)
    else void proceed(response).catch(() => setError('No pudimos guardar tus datos para continuar.'))
  } }
  else if (emailProof && error && !response) action = { label: 'Reintentar', run: () =>
    run(signal => confirmGoogleEmail(emailProof, signal), 'Email confirmado') }
  if (continuation?.purpose === 'LINK_GOOGLE_ACCOUNT') {
    title = 'Tu cuenta, como siempre'
    detail = 'Google confirmó tu email. Continuá para vincular este acceso a tu cuenta de PadelCheck.'
    action = { label: 'Vincular y continuar', run: () => resolve({ action: 'LINK_GOOGLE_ACCOUNT' }) }
  } else if (continuation?.purpose === 'EMAIL_VERIFICATION_REQUIRED') {
    const sent = continuation.progress.allowedActions.includes('CONFIRM_EMAIL_OWNERSHIP')
    title = sent ? 'Revisá tu email' : 'Confirmá tu email'
    detail = sent ? 'Te enviamos un enlace de un solo uso. Abrilo para continuar.'
      : 'Para continuar con esta cuenta de Google, necesitamos verificar tu correo.'
    action = { label: sent ? 'Reenviar enlace' : 'Enviar enlace', run: () => resolve({ action: 'SEND_EMAIL_OWNERSHIP' }) }
  } else if (continuation?.purpose === 'SELECT_ACTIVITY') {
    title = 'Elegí tu perfil'
    detail = 'Seleccioná la opción que mejor te represente'
  } else if (continuation?.purpose === 'COMPLETE_CLUB_ONBOARDING') {
    title = 'Sigamos con tu club'
    detail = 'El siguiente paso es completar los datos del club.'
    action = { label: 'Completar datos del club', run: () => { if (response) void proceed(response, true).catch(() => setError('No pudimos guardar tus datos para continuar.')) } }
  } else if (reviewProfile) {
    title = 'Completá tu perfil de jugador'
    detail = 'Faltan tus datos deportivos para completar el registro.'
    action = { label: 'Completar datos deportivos', run: () => setShowPlayerFields(true) }
  } else if (profile) {
    title = 'Completá tus datos deportivos'
    const selectedGender = profile.progress.gender || gender
    const categoryId = profile.progress.baseCategoryId || category
    if (selectedGender && categoryId) action = { label: 'Continuar', run: () =>
      resolve({ action: 'COMPLETE_PLAYER_PROFILE', gender: selectedGender, baseCategoryId: categoryId }) }
  }

  if (takeCredential && error && !response && (!errorCode || errorCode === 'AUTH_GOOGLE_INVALID_TOKEN' || errorCode === 'AUTH_CONTINUATION_INVALID')) {
    const expired = !!errorCode
    return <GoogleEntryStatus status={expired ? 'expired' : 'network'} close={expired ? () => { close(); router.replace({ pathname: '/login', params: returnPath ? { returnUrl: returnPath } : {} }) } : close} retry={() => { close(); onRetry?.() }} />
  }
  return <Shell identity><ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 16, paddingTop: 28, paddingBottom: 24 }}>
    <Text accessibilityRole="header" className={continuation?.purpose === 'SELECT_ACTIVITY' ? 'font-inter-600 text-[28px] leading-8 text-[#120F18]' : 'font-inter-600 text-2xl text-[#120F18]'}>{title}</Text>
    {detail && <Text className="mt-4 font-sans text-base leading-6 text-[#605E64]">{detail}</Text>}
    {busy && !continuation && !response && <><View className="mt-5"><Banner tone="info" title="Comprobando tu identidad" detail="Esperá un momento. No hace falta iniciar el acceso otra vez." /></View><View className="min-h-[112px] flex-1 items-center justify-center"><ActivityIndicator accessibilityLabel="Validando acceso" color="#120F18" size="large" /></View></>}
    {!!error && <View className="mt-4"><Banner title="No pudimos continuar" detail={error} /></View>}
    {continuation?.purpose === 'COMPLETE_CLUB_ONBOARDING' && <>
      <View className="mt-5"><Banner tone="success" title="Identidad y email confirmados" detail="No necesitás crear una contraseña para continuar con Google." /></View>
      <Text className="mt-5 font-sans text-base leading-6 text-[#605E64]">Cuenta y email completos · Pendientes: club, plan y sede/canchas. Todavía no se creó un club.</Text>
    </>}
    {reviewProfile && <>
      <View className="mt-5"><Banner title="Identidad confirmada" detail={profile.progress.emailHint ?? ''} tone="success" /></View>
      <Text className="mt-5 font-sans text-base leading-6 text-[#605E64]">Usamos únicamente tus datos guardados. Revisá tu nombre, rama y categoría en el siguiente paso.</Text>
    </>}
    {!profile && continuation?.purpose !== 'COMPLETE_CLUB_ONBOARDING' && continuation?.progress.emailHint && <View className="mt-5"><Banner
      title={continuation.purpose === 'LINK_GOOGLE_ACCOUNT' ? 'Mismo email acreditado' : 'Un paso para cuidar tu cuenta'}
      detail={continuation.progress.emailHint} tone="info" /></View>}
    {continuation?.purpose === 'SELECT_ACTIVITY' && <View className="mt-8 gap-4">
      {([{ key: 'PLAYER', title: 'Jugador', icon: personXml, copy: 'Torneos, partidos y resultados.' },
        { key: 'CLUB', title: 'Administrador de club', icon: clubXml, copy: 'Torneos y jugadores de tu club.' }] as const).map(item =>
        <Pressable key={item.key} accessibilityRole="button" disabled={busy} accessibilityState={{ disabled: busy }}
          onPress={() => resolve({ action: 'SELECT_ACTIVITY', activity: item.key })}
          className="min-h-[120px] flex-row items-center gap-3 rounded-lg border border-[#E7E7E8] bg-white p-4">
          <View className="h-12 w-12 items-center justify-center rounded-full bg-[#EEF0C1]"><SvgXml xml={item.icon} width={24} height={24} /></View>
          <View className="flex-1 gap-1"><Text className="font-inter-600 text-base">{item.title}</Text><Text className="font-sans text-sm text-[#605E64]">{item.copy}</Text></View>
          <SvgXml xml={'<svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M3 10h13M10 4l6 6-6 6" stroke="#929196" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>'} width={20} height={20} />
        </Pressable>)}
    </View>}
    {(profile && showPlayerFields || addActivity === 'PLAYER') && <View className="mt-6 gap-4">
      {!!playerName && <View className="gap-1 rounded-lg border border-[#E7E7E8] bg-[#F7F7F7] p-3">
        <Text className="font-inter-500 text-sm text-[#605E64]">Nombre y apellido</Text>
        <Text className="font-inter-500 text-base text-[#120F18]">{playerName}</Text>
      </View>}
      {!continuation?.progress.gender && !pendingPlayerProfile?.gender && <View className="gap-2">
        <Text accessible={false} className="font-inter-500 text-sm leading-5 text-[#120F18]">Sexo <Text className="text-[#EF4444]">*</Text></Text>
        <SearchPicker accessibilityLabel="Sexo, obligatorio" title="Sexo" searchPlaceholder="Buscar" placeholder="Seleccioná tu sexo"
          value={gender} options={[{ id: 'MALE', name: 'Caballeros' }, { id: 'FEMALE', name: 'Damas' }]}
          onSelect={id => { if (id === 'MALE' || id === 'FEMALE') setGender(id) }} disabled={busy} />
      </View>}
      {!continuation?.progress.baseCategoryId && !pendingPlayerProfile?.baseCategoryId && <View className="gap-2">
        <Text accessible={false} className="font-inter-500 text-sm leading-5 text-[#120F18]">Categoría <Text className="text-[#EF4444]">*</Text></Text>
        <SearchPicker accessibilityLabel="Categoría, obligatorio" title="Categoría" searchPlaceholder="Buscar categoría" placeholder="Seleccioná tu categoría"
          value={category} options={categories} onSelect={setCategory} disabled={busy || !categories.length} />
      </View>}
      {catalogError && <Pressable accessibilityRole="button" onPress={() => { setCatalogError(false); setCatalogAttempt(value => value + 1) }}>
        <Text className="py-3 underline">Reintentar la carga de categorías</Text></Pressable>}
    </View>}
    {!(busy && !continuation && !response) && <View className="mt-auto gap-2 pt-8">
      {action && <Button loading={busy} disabled={busy} onPress={action.run} className="h-12 rounded-lg"><Text className="font-inter-500">{action.label}</Text></Button>}
      <Button variant={continuation?.purpose === 'SELECT_ACTIVITY' ? 'ghost' : 'secondary'} disabled={!!profile && busy} onPress={profile && showPlayerFields ? () => setShowPlayerFields(false) : close} className="h-12 rounded-lg">
        <Text className="font-inter-500">{profile ? 'Volver' : 'Volver al acceso'}</Text>
      </Button>
    </View>}
  </ScrollView></Shell>
}
