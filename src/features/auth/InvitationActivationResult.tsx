import { ScrollView, Text, View } from 'react-native'
import { Button } from '@/components/ui/button'
import { Banner, Shell } from './RegisterShell'

export function InvitationActivationResult({ onContinue }: { onContinue: () => void }) {
  return <Shell identity><ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 16, paddingTop: 32, paddingBottom: 24 }}>
    <Text accessibilityRole="header" className="font-inter-600 text-2xl leading-8 text-[#120F18]">Tu cuenta está activa</Text>
    <View className="mt-5"><Banner tone="success" title="Tu perfil sigue con vos"
      detail="Conservás tu categoría, clubes e historial. Ya podés entrar con Google." /></View>
    <Button onPress={onContinue} className="mt-auto h-12 rounded-lg">Continuar</Button>
  </ScrollView></Shell>
}

export function InvitationAccountUnavailable({ onClose }: { onClose: () => void }) {
  return <Shell identity><ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 16, paddingTop: 32, paddingBottom: 24 }}>
    <Text accessibilityRole="header" className="font-inter-600 text-2xl leading-8 text-[#120F18]">No podés acceder a esta cuenta</Text>
    <View className="mt-5 rounded-lg border border-[#E7E7E8] bg-[#F7F7F7] p-3">
      <Text className="font-inter-600 text-sm text-[#120F18]">Acceso no habilitado</Text>
      <Text className="mt-1 font-sans text-xs leading-4 text-[#605E64]">Ingresar con Google o verificar el email no cambia el bloqueo o la baja de tu cuenta.</Text>
    </View>
    <Button onPress={onClose} className="mt-auto h-12 rounded-lg">Volver al acceso</Button>
  </ScrollView></Shell>
}
