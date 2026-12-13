import { router } from 'expo-router'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { GoogleEntry } from './GoogleJourney'
import type { AccessActivity } from './api/google'

export function RegistrationMethod({ intent, returnPath, onEmail }: { intent: AccessActivity; returnPath?: string | null; onEmail: () => void }) {
  const player = intent === 'PLAYER'
  return <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 16, paddingTop: 32, paddingBottom: 58 }}>
    <Text accessibilityRole="header" className="font-inter-600 text-[24px] leading-[32px] text-[#120F18]">{player ? 'Registrarme como jugador' : 'Registrar mi club'}</Text>
    <Text className="mt-4 font-sans text-[16px] leading-[24px] text-[#605E64]">{player ? 'Creá tu cuenta para jugar torneos y seguir tus resultados.' : 'Creá tu cuenta. Después configurás tu club, el plan y la primera sede.'}</Text>
    <View className="mt-auto gap-4 pt-8">
      <Pressable accessibilityRole="button" onPress={onEmail} className="h-12 items-center justify-center rounded-lg bg-[#C9CF38]"><Text className="font-inter-500 text-sm">Registrarme con email</Text></Pressable>
      <View className="h-6 flex-row items-center gap-3"><View className="h-px flex-1 bg-[#B6B5B7]"/><Text className="text-[#605E64]">o</Text><View className="h-px flex-1 bg-[#B6B5B7]"/></View>
      <GoogleEntry intent={intent} returnPath={returnPath} />
      <View className="min-h-11 flex-row items-center justify-center gap-2"><Text className="font-inter-500 text-sm text-[#605E64]">¿Ya tenés cuenta?</Text><Pressable accessibilityRole="button" onPress={() => router.replace({ pathname: '/login', params: returnPath ? { returnUrl: returnPath } : {} })}><Text className="font-inter-500 text-sm text-[#120F18] underline">Iniciar sesión</Text></Pressable></View>
    </View>
  </ScrollView>
}
