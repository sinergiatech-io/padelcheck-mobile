import { Link } from 'expo-router'
import { ArrowForwardIcon, UsersIcon } from '@/components/icons/TournamentCardIcons'
import { Pressable, Text, View } from 'react-native'
import { Button } from '@/components/ui/button'
import { canOpenEventEnrollment } from '../api/events.api'
import { eventCategoryOpenEnrollmentPath, eventCategoryTabPath, getDefaultCategoryTab } from '../category-routes'
import { confirmedPairs } from '../registration-state'
import type { PlayerEventCategory, PlayerEventDetail } from '../types'

type EventCategoryCardProps = {
  event: PlayerEventDetail
  category: PlayerEventCategory
}

export function EventCategoryCard({ event, category }: EventCategoryCardProps) {
  const detailPath = eventCategoryTabPath(event.id, category.id, getDefaultCategoryTab(event.status))
  const count = confirmedPairs(category)

  return (
    <View className="rounded-2xl border border-divider bg-surface p-[15px]">
      <Link href={detailPath} asChild>
        <Pressable className="min-h-14 flex-row items-center justify-between gap-4">
          <View className="min-w-0 flex-1 gap-2">
            <Text className="font-inter-600 text-base leading-6 text-dark-900">{category.displayName ?? category.name}</Text>
            <View className="flex-row items-center gap-2">
              <UsersIcon size={24} color="#605E64" />
              <Text className="font-inter-500 text-body-sm leading-5 text-[#605e64]">
                {count} {count === 1 ? 'pareja' : 'parejas'}
              </Text>
            </View>
          </View>
          <ArrowForwardIcon size={24} color="#605E64" />
        </Pressable>
      </Link>
      {canOpenEventEnrollment(event, category) && (
        <Link href={eventCategoryOpenEnrollmentPath(event.id, category.id)} asChild>
          <Button className="mt-4 h-10 w-full rounded-lg" hitSlop={2}>Inscribirse</Button>
        </Link>
      )}
    </View>
  )
}
