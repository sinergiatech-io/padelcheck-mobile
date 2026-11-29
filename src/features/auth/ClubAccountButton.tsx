import { router } from 'expo-router'
import { Pressable, Text, View } from 'react-native'
import { useAuth } from '@/context/AuthContext'

export function ClubAccountButton() {
  const { user } = useAuth()
  return <Pressable accessibilityRole="button" accessibilityLabel="Mi cuenta"
    onPress={() => router.push({ pathname: '/auth-continue', params: { account: '1' } })}
    style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
    <View className="items-center justify-center rounded-full bg-[#c9cf38]" style={{ width: 32, height: 32 }}>
      <Text className="font-inter-500 text-[#120f18]" style={{ fontSize: 12 }}>{user?.firstName?.[0]}{user?.lastName?.[0]}</Text>
    </View>
  </Pressable>
}
