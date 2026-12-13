import { ChevronRight } from 'lucide-react-native'
import { SvgXml } from 'react-native-svg'
import { personXml, clubXml } from '@/features/auth/auth-icons'
import { Shell, Banner } from '@/features/auth/RegisterShell'
import { Button } from '@/components/ui/button'
import { StartupReady } from '@/features/startup/StartupReady'
import { useEffect } from 'react'
import { BackHandler, Pressable, ScrollView, Text, View } from 'react-native'
import { Redirect, Stack, router, useLocalSearchParams } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useAuth } from '@/context/AuthContext'
import { acceptedReturnPath, accessChoices, destinationPath, guardRedirect } from '@/features/auth/access-destination'
import { AUTH_COPY, continueMessage } from '@/features/auth/auth-copy'
import { SessionUnverified } from '@/features/auth/SessionUnverified'
import { ROUTES } from '@/lib/constants'

export default function AuthContinueScreen() {
  const insets = useSafeAreaInsets()
  const { phase, user, destination, chooseContext, retryValidation, logout } = useAuth()
  const { account, origin } = useLocalSearchParams<{ account?: string; origin?: string }>()
  const choices = accessChoices(user?.accessContexts).filter(choice => !user?.pendingPlayerProfile || !user.accessContexts?.some(context => context.activity === 'CLUB') || choice.activity !== 'PLAYER').sort((a, b) => Number(a.activity !== 'PLAYER') - Number(b.activity !== 'PLAYER'))
  const reason = destination?.kind === 'continue' ? destination.reason : 'unavailable'
  const message = continueMessage(reason)

  useEffect(() => {
    if (account !== '1' && reason === 'multiple-activities' && choices.length === 1 && chooseContext(choices[0].key)) {
      const choice = choices[0]
      router.replace(choice.destination.kind === 'continue' ? '/register/club' : destinationPath('native', choice.destination))
    }
  }, [account, reason, choices.map(choice => choice.key).join('|'), chooseContext])

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => { if (account === '1' && router.canGoBack()) router.back(); else if (account !== '1') void logout(); return true })
    return () => subscription.remove()
  }, [account, logout])

  if (phase === 'checking') {
    return <View className="flex-1 bg-[#120F18]" />
  }
  if (phase === 'unverified') return <SessionUnverified />
  if (phase !== 'ready' || !destination) return <Redirect href={ROUTES.login} />
  if (destination.kind !== 'continue' && account !== '1') {
    return <Redirect href={acceptedReturnPath('native', destination, null)} />
  }

  const originLost = account === '1' && !!origin && (destination.kind === 'continue' || guardRedirect('native', destination, origin) !== null)
  if (originLost || reason === 'unavailable' && destination.kind === 'continue') return <Shell identity><View className="flex-1 px-4 pb-6 pt-8">
    <Text accessibilityRole="header" className="font-inter-600 text-2xl leading-8">{choices.length ? 'Elegí una actividad disponible' : 'Tu acceso no está disponible'}</Text>
    <View className="mt-5"><Banner tone={choices.length ? 'warning' : 'info'} title={choices.length ? 'No podés volver al contexto anterior' : 'No tenés una actividad habilitada'} detail={choices.length ? 'Revisamos tus permisos actuales. Podés continuar con una actividad disponible.' : 'La cuenta no tiene un contexto con permiso para continuar. Cambiar de actividad no habilita el acceso.'} /></View>
    {choices.length > 0 && <Text className="mt-5 font-sans text-base leading-6 text-[#605e64]">Si tenés un registro pendiente, retomá el primer paso incompleto.</Text>}
    <View className="mt-auto gap-2 pt-8">{choices.map(choice => <Button key={choice.key} className="h-12" onPress={() => { if (chooseContext(choice.key)) router.replace(choice.destination.kind === 'continue' ? '/register/club' : destinationPath('native', choice.destination)) }}>{choice.activity === 'PLAYER' ? 'Como jugador' : 'Administrar mi club'}</Button>)}<Button variant={choices.length ? 'secondary' : 'primary'} className="h-12" onPress={() => void logout()}>Volver al acceso</Button></View>
  </View></Shell>
  if (choices.length > 1 && (reason === "multiple-activities" || account === "1")) return <Shell identity>
    <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 16, paddingTop: 32, paddingBottom: 24 }}>
      <Text accessibilityRole="header" className="font-inter-600 text-2xl">Elegí cómo continuar</Text>
      <Text className="mt-3 font-sans text-base leading-6 text-[#605e64]">Podés alternar entre ambas actividades con la misma cuenta.</Text>
      <View className="mt-8 gap-4">{choices.map(choice => <Pressable key={choice.key} accessibilityRole="button"
        className="min-h-[120px] flex-row items-center gap-3 rounded-lg border border-[#E7E7E8] p-4" onPress={() => {
          if (chooseContext(choice.key)) router.replace(choice.destination.kind === "continue" ? "/register/club" : destinationPath("native", choice.destination))
        }}><View className="h-12 w-12 items-center justify-center rounded-full bg-[#eef0c1]"><SvgXml xml={choice.activity === 'PLAYER' ? personXml : clubXml} width={24} height={24} /></View><View className="flex-1 gap-1"><Text className="font-inter-600 text-lg">{choice.activity === "PLAYER" ? "Como jugador" : "Administrar mi club"}</Text><Text className="font-sans text-sm text-[#605e64]">{choice.activity === 'PLAYER' ? 'Torneos, partidos y resultados.' : 'Torneos y jugadores de tu club.'}</Text></View><ChevronRight size={20} color="#929195" /></Pressable>)}</View>
      <Pressable className="mt-auto min-h-12 items-center justify-center" accessibilityRole="button"
        onPress={() => {
          if (account !== "1") void logout()
          else if (router.canGoBack()) router.back()
          else router.replace(destinationPath("native", destination))
        }}>
        <Text className="font-inter-500">{account === "1" ? "Cancelar" : "Volver al acceso"}</Text></Pressable>
    </ScrollView>
  </Shell>

  return (
    <StartupReady><View className="flex-1 justify-center bg-[#FEFEFE] px-4" style={{ paddingTop: insets.top, paddingBottom: insets.bottom + 24 }}>
      <Stack.Screen options={{ gestureEnabled: false, headerShown: false }} />
      <Text className="font-inter-600 text-2xl leading-8 text-[#120F18]">{message.title}</Text>
      {message.detail ? <Text className="mt-3 font-sans text-base leading-6 text-[#605E64]">{message.detail}</Text> : null}
      {reason === 'pending-setup' ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.replace('/register/club')}
          className="mt-8 h-12 items-center justify-center rounded-lg bg-[#C9CF38]"
        >
          <Text className="font-inter-500 text-sm text-[#120F18]">{AUTH_COPY.continueRegistration}</Text>
        </Pressable>
      ) : null}
      <Pressable
        onPress={retryValidation}
        className={`${reason === 'pending-setup' ? 'mt-3 border border-[#120F18]' : 'mt-8 bg-[#C9CF38]'} h-12 items-center justify-center rounded-lg`}
      >
        <Text className="font-inter-500 text-sm text-[#120F18]">{AUTH_COPY.retry}</Text>
      </Pressable>
      <Pressable
        onPress={() => void logout()}
        className="mt-3 h-12 items-center justify-center rounded-lg border border-[#120F18]"
      >
        <Text className="font-inter-500 text-sm text-[#120F18]">{AUTH_COPY.backToAccess}</Text>
      </Pressable>
    </View></StartupReady>
  )
}
