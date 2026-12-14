import { useEffect, useState } from 'react'
import { Modal, Pressable, Text, View } from 'react-native'
import { usePathname } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { listenForUnexpectedFailure } from '@/lib/http-client'
import { HelpScreen } from './HelpScreen'

export function ReportNotice() {
  const path = usePathname()
  const insets = useSafeAreaInsets()
  const [state, setState] = useState<'idle' | 'offer' | 'open'>('idle')
  useEffect(() => {
    setState('idle')
    return listenForUnexpectedFailure(() => setState(old => old === 'idle' ? 'offer' : old))
  }, [path])
  const close = () => setState('idle')
  if (state === 'idle') return null
  if (state === 'open') return <Modal onRequestClose={close}><HelpScreen close={close} /></Modal>
  return <View style={{ position: 'absolute', top: insets.top + 8, left: 16, right: 16, elevation: 8 }}
    className="flex-row items-center rounded-xl bg-[#120F18] px-4">
    <Pressable className="flex-1 py-4" accessibilityRole="button" onPress={() => setState('open')}>
      <Text className="font-inter-500 text-white">Reportar un problema</Text>
    </Pressable>
    <Pressable accessibilityRole="button" onPress={close} className="p-3"><Text className="text-white">Cerrar</Text></Pressable>
  </View>
}
