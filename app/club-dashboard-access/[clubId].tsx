import { useEffect, useRef } from 'react'
import { Redirect, router, useLocalSearchParams } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { Text, View } from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/context/AuthContext'
import { clubDashboardAccessPath, completedClubChoice } from '@/features/auth/access-destination'
import { Banner } from '@/features/auth/RegisterShell'
import { DashboardIcon } from '@/features/club/dashboard/DashboardIcon'
import { StartupReady } from '@/features/startup/StartupReady'

export default function ClubDashboardAccessScreen() {
  const { clubId = '' } = useLocalSearchParams<{ clubId: string }>()
  const { bottom } = useSafeAreaInsets()
  const { phase, user, destination, chooseContext, retryValidation, logout } = useAuth()
  const attempted = useRef(false)
  const choice = phase === 'ready' ? completedClubChoice(user?.accessContexts, clubId) : undefined
  const selected = !!choice && destination?.kind === 'club' && destination.clubId === clubId
  const checking = phase === 'checking' || !!choice || (phase === 'ready' && !attempted.current)

  useEffect(() => {
    if (phase !== 'ready') return
    if (choice && !selected) chooseContext(choice.key)
    else if (!choice && !attempted.current) {
      attempted.current = true
      void retryValidation()
    }
  }, [choice, chooseContext, phase, retryValidation, selected])

  if (selected) return <Redirect href="/dashboard" />

  const returnUrl = clubDashboardAccessPath(clubId) ?? '/club-dashboard-access/unavailable'
  const sessionRequired = phase === 'anonymous'
  return <StartupReady><SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: '#120f18' }}>
    <StatusBar style="light" />
    <Text accessibilityRole="header" className="px-4 py-2 font-inter-700 text-xl leading-8 text-[#fefefe]">Dashboard</Text>
    <View className="flex-1 bg-[#f6f6f6] px-4 pt-[27px]" style={{ paddingBottom: Math.max(24, bottom) + 56 }}>
      {checking ? <Banner tone="info" icon={<DashboardIcon name="clock" />} title="Estamos preparando el acceso a tu club." />
        : sessionRequired ? <Banner tone="warning" icon={<DashboardIcon name="warning" />} title="Iniciá sesión para acceder a tu club." />
          : <Banner icon={<DashboardIcon name="error" />} title="No pudimos abrir el dashboard." detail="La configuración de tu club está guardada." />}
      {!checking && <View className="mt-auto gap-2">
        <Button className="h-12" onPress={sessionRequired
          ? () => router.replace({ pathname: '/login', params: { returnUrl } })
          : () => void retryValidation()}>{sessionRequired ? 'Iniciar sesión' : 'Reintentar'}</Button>
        {phase === 'ready' && <Button variant="ghost" onPress={() => void logout()}>Ingresar con otra cuenta</Button>}
      </View>}
    </View>
  </SafeAreaView></StartupReady>
}
