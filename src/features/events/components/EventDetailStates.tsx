import { Skeleton } from '@/components/ui/skeleton'
import { Image, Text, View } from 'react-native'
import { SvgUri } from 'react-native-svg'
import { cn } from '@/lib/utils'

const icons = {
  court: require('@/assets/event-detail/court.svg'),
  error: require('@/assets/event-detail/error.svg'),
  search: require('@/assets/event-detail/search.svg'),
}

export function EventDetailIcon({ name }: { name: keyof typeof icons }) {
  return (
    <View className="h-6 w-6 items-center justify-center" accessible={false}>
      <SvgUri uri={Image.resolveAssetSource(icons[name])?.uri ?? null} width={20} height={name === 'court' ? 20.5 : 20} />
    </View>
  )
}

export function EventDetailSkeleton() {
  return (
    <Skeleton accessibilityRole="progressbar" accessibilityLabel="Cargando evento" className="gap-4">
      <View className="h-[287px] rounded-xl bg-[#ddd]" />
      <View className="h-5 w-[166px] rounded bg-[#ddd]" />
      <View className="h-[88px] rounded-xl bg-[#ddd]" />
      <View className="h-[88px] rounded-xl bg-[#ddd]" />
    </Skeleton>
  )
}

export function EventDetailNotice({ unavailable, permission }: { unavailable: boolean; permission: string | null }) {
  return (
    <View accessibilityRole="alert" className={cn(
      'min-h-[62px] flex-row items-center gap-3 rounded-lg border px-3 py-2',
      unavailable || permission ? 'border-divider bg-[#f8f8f8]' : 'border-[#fac5c5] bg-[#fdecec]',
    )}>
      <EventDetailIcon name={unavailable ? 'search' : 'error'} />
      <View className="flex-1">
        <Text className="font-inter-600 text-body-sm leading-5 text-dark-900">
          {unavailable ? 'Evento no encontrado' : 'No pudimos cargar el evento'}
        </Text>
        <Text className="font-sans text-caption leading-4 text-[#605e64]">
          {permission ?? (unavailable ? 'Volvé al listado para elegir otro evento.' : 'Revisá tu conexión e intentá de nuevo.')}
        </Text>
      </View>
    </View>
  )
}
