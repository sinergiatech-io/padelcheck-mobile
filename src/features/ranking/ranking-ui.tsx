import type { ReactNode } from 'react'
import { ActivityIndicator, Pressable, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import { SvgUri, SvgXml } from 'react-native-svg'
import { Image } from 'react-native'
import { venueIcons } from '@/features/club/venues/venue-icons'

const trophy = Image.resolveAssetSource(require('./trophy-empty.svg'))?.uri

export function RankingShell({ children }: { children: ReactNode }) {
  return <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: '#100e16' }}>
    <StatusBar style="light" />
    <View className="flex-1 bg-[#fefefe]">{children}</View>
  </SafeAreaView>
}

export function RankingHeader({ title, onBack, disabled }: { title: string; onBack: () => void; disabled?: boolean }) {
  return <View className="h-14 flex-row items-center bg-[#100e16] px-4">
    <Pressable accessibilityRole="button" accessibilityLabel="Volver" disabled={disabled}
      onPress={onBack} className="size-10 items-center justify-center">
      <SvgXml xml={venueIcons.back.xml} width={24} height={24} />
    </Pressable>
    <Text accessibilityRole="header" className="font-inter-700 text-xl leading-7 text-white">{title}</Text>
  </View>
}

export function RankingEmpty({ children }: { children: string }) {
  return <View accessibilityLiveRegion="polite" className="min-h-14 items-center justify-center gap-1 rounded-2xl border border-[#dfdfdf] px-1 py-1">
    {trophy && <SvgUri uri={trophy} width={24} height={24} />}
    <Text className="text-center font-inter-500 text-sm text-[#605e64]">{children}</Text>
  </View>
}

export function RankingLoading({ children }: { children: string }) {
  return <View accessibilityLiveRegion="polite" className="items-center gap-4">
    <View className="size-[72px] items-center justify-center">
      <ActivityIndicator size="large" color="#c9cf38" style={{ transform: [{ scale: 1.7 }] }} />
    </View>
    <Text className="font-inter-500 text-sm text-[#605e64]">{children}</Text>
  </View>
}
