import { Modal, Text, View } from 'react-native'
import { Button } from '@/components/ui/button'
import { useEnrollmentModal } from '../context/EnrollmentModalContext'

export function EnrollmentAvailabilityModal({ categoryName }: { categoryName: string }) {
  const { isOpen, close } = useEnrollmentModal()
  return (
    <Modal visible={isOpen} transparent animationType="fade" onRequestClose={close}>
      <View className="flex-1 items-center justify-center bg-black/40 p-4">
        <View accessibilityViewIsModal className="w-full max-w-[375px] rounded-2xl bg-surface">
          <Text accessibilityRole="header" className="border-b border-divider px-4 py-4 font-inter-700 text-body-sm text-dark-900">Nueva inscripción</Text>
          <View className="gap-3 p-6">
            <Text className="font-inter-600 text-body-sm text-dark-900">{categoryName}</Text>
            <Text className="font-sans text-body-sm text-dark-700">La inscripción en línea todavía no está disponible.</Text>
            <Button className="mt-2 h-11" onPress={close}>Cerrar</Button>
          </View>
        </View>
      </View>
    </Modal>
  )
}
