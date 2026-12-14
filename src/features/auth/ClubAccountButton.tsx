import { useState } from 'react'
import { Modal, Pressable, ScrollView, Text, View } from 'react-native'
import { router, usePathname } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { EllipsisVertical } from 'lucide-react-native'
import { useAuth } from '@/context/AuthContext'
import { accessChoices } from '@/features/auth/access-destination'
import { GoogleJourney } from '@/features/auth/GoogleJourney'

export function ClubAccountButton({ player = false }: { player?: boolean }) {
  const { user, logout } = useAuth()
  const insets = useSafeAreaInsets()
  const origin = usePathname()
  const [open, setOpen] = useState(false)
  const [activity, setActivity] = useState<'PLAYER' | 'CLUB'>()
  const choices = accessChoices(user?.accessContexts)
  const other = choices.some(choice => choice.activity === (player ? 'CLUB' : 'PLAYER')) && (player || !user?.pendingPlayerProfile)
  return <>
    <Pressable accessibilityRole="button" accessibilityLabel={player ? 'Opciones del perfil' : 'Mi cuenta'} accessibilityState={{ expanded: open }}
      onPress={() => setOpen(true)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
      {player ? <EllipsisVertical size={20} color="#ffffff" /> : <View className="items-center justify-center rounded-full bg-[#c9cf38]" style={{ width: 32, height: 32 }}>
        <Text className="font-inter-500 text-[#120f18]" style={{ fontSize: 12 }}>{user?.firstName?.[0]}{user?.lastName?.[0]}</Text>
      </View>}
    </Pressable>
    <Modal transparent={!activity} visible={open} animationType="slide" onRequestClose={() => { if (activity) setActivity(undefined); else setOpen(false) }}>
      {activity ? <GoogleJourney addActivity={activity} close={() => { setActivity(undefined); setOpen(false) }} /> : <View className="flex-1 justify-end bg-black/40" accessibilityViewIsModal>
        <Pressable className="flex-1" accessibilityRole="button" accessibilityLabel="Cerrar menú" onPress={() => setOpen(false)} />
        <ScrollView bounces={false} style={{ maxHeight: '90%', backgroundColor: '#fefefe', borderTopLeftRadius: 24, borderTopRightRadius: 24 }} contentContainerStyle={{ paddingTop: 12, paddingBottom: Math.max(insets.bottom, 24) }}>
          <View className="h-5 items-center justify-center"><View className="h-1 w-10 rounded bg-[#d1d1d1]" /></View>
          {!player && <View className="gap-1 px-6 pb-5 pt-3"><Text className="font-inter-600 text-lg leading-6 text-[#120f18]">{user?.firstName} {user?.lastName}</Text><Text className="font-inter-400 text-sm leading-5 text-[#605e64]">{user?.email}</Text>{user?.activeClub?.name && <Text className="font-inter-400 text-xs leading-4 text-[#605e64]">Administrando {user.activeClub.name}</Text>}</View>}
          <View className="pt-2">
            <Pressable accessibilityRole="button" className="min-h-[52px] justify-center px-6 py-3" onPress={() => { if (other) { setOpen(false); router.push({ pathname: '/auth-continue', params: { account: '1', origin } }) } else setActivity(player ? 'CLUB' : 'PLAYER') }}><Text className="font-inter-400 text-base text-[#120f18]">{other ? 'Cambiar de perfil' : player ? 'Registrar mi club' : user?.pendingPlayerProfile ? 'Continuar registro de jugador' : 'Crear perfil de jugador'}</Text></Pressable>
            {user?.hasLocalPassword !== undefined && <Pressable accessibilityRole="button" className="min-h-[52px] justify-center px-6 py-3" onPress={() => { setOpen(false); router.push(user.hasLocalPassword ? '/profile-settings/password' : '/forgot-password') }}><Text className="font-inter-400 text-base text-[#120f18]">{user.hasLocalPassword ? 'Cambiar contraseña' : 'Crear contraseña'}</Text></Pressable>}
            <View className="mx-6 h-px bg-[#e8e8e8]" />
            <Pressable accessibilityRole="button" className="min-h-[52px] justify-center px-6 py-3" onPress={() => { setOpen(false); router.push('/help') }}><Text className="font-inter-400 text-base">Ayuda y soporte</Text></Pressable>
            <Pressable accessibilityRole="button" className="min-h-[52px] justify-center px-6 py-3" onPress={() => { setOpen(false); void logout() }}><Text className="font-inter-400 text-base text-[#d93d3d]">Cerrar sesión</Text></Pressable>
          </View>
        </ScrollView>
      </View>}
    </Modal>
  </>
}
