import { Pencil, Trash2 } from 'lucide-react-native'
import { Pressable, Text, View } from 'react-native'
import { PlayerPersonIcon } from '@/components/icons/PlayerPersonIcon'
import { useEnrollmentModal } from '@/features/events/context/EnrollmentModalContext'
import type { Registration, RegistrationPlayer } from '../types'

export function RegistrationPlayerCell({ player, wrapName = false }: { player: RegistrationPlayer; wrapName?: boolean }) {
  return (
    <View className="min-w-0 flex-1 flex-row items-center gap-3">
      <View className="h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-500/10">
        <PlayerPersonIcon size={20} color="#C9CF38" />
      </View>
      <View className="min-w-0 flex-1">
        <Text className="font-inter-600 text-body-sm leading-6 text-dark-900" numberOfLines={wrapName ? undefined : 1}>
          {player.name}
        </Text>
        {player.location ? <Text className="font-sans text-caption leading-4 text-[#6b7280]" numberOfLines={1}>
          {player.location}
        </Text> : null}
      </View>
    </View>
  )
}

type RegistrationPairItemProps = {
  registration: Registration
  rank: number
  showDivider: boolean
  canManage: boolean
}

function RegistrationPairItem({ registration, rank, showDivider, canManage }: RegistrationPairItemProps) {
  const { openEdit, openCancel } = useEnrollmentModal()

  return (
    <View className="gap-2 p-2">
      <View className="flex-row items-center gap-2">
        <Text className="font-inter-700 text-lg leading-7 text-primary-500">#{rank}</Text>
        {registration.status === 'WAITLIST' && <Text className="rounded-full bg-[#d1e0fa] px-2 py-0.5 font-sans text-caption font-medium">Lista de espera</Text>}
      </View>
      <View className="flex-row gap-3 py-2">
        <RegistrationPlayerCell player={registration.players[0]} />
        <RegistrationPlayerCell player={registration.players[1]} />
      </View>
      {registration.isOwn && canManage ? (
        <View className="flex-row gap-4">
          <Pressable onPress={() => openCancel(registration)} accessibilityRole="button" className="flex-1 flex-row items-center justify-center gap-2 rounded-lg bg-[#fdecec] px-2 py-2">
            <Trash2 size={24} color="#D93E3E" />
            <Text className="font-sans text-body-sm font-medium text-[#d93e3e]">Eliminar</Text>
          </Pressable>
          <Pressable
            onPress={() => openEdit(registration)}
            className="flex-1 flex-row items-center justify-center gap-2 rounded-lg bg-[#fef5e7] px-2 py-2"
          >
            <Pencil size={24} color="#DF900A" />
            <Text className="font-sans text-body-sm font-medium text-[#df900a]">Editar</Text>
          </Pressable>
        </View>
      ) : null}
      {showDivider ? <View className="h-px w-full bg-[#e7e7e8]" /> : null}
    </View>
  )
}

export function RegistrationList({ registrations, canManage = false }: { registrations: Registration[]; canManage?: boolean }) {
  return (
    <View className="w-full gap-2 rounded-2xl border border-[#e7e7e8] bg-surface p-2">
      {registrations.map((registration, index) => (
        <RegistrationPairItem
          key={registration.id}
          registration={registration}
          rank={registration.waitlistPosition ?? index + 1}
          canManage={canManage}
          showDivider={index < registrations.length - 1}
        />
      ))}
    </View>
  )
}
