import { Link } from 'expo-router'
import { Pressable, Text, View } from 'react-native'
import {
  ArrowForwardIcon,
  CalendarTodayIcon,
  LocationOnIcon,
  MoneyIcon,
  TrophyIcon,
} from '@/components/icons/TournamentCardIcons'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import type { Event } from '../types'
import { EventFlyerCover } from './EventFlyerCover'
import { getEventStatusChip } from '../event-status-chip'

const PRIMARY_600 = '#B4BA2F'

type CardEvent = Pick<Event, 'id' | 'title' | 'club' | 'status' | 'locationName' | 'dateLabel' | 'flyerUrl' | 'flyerPositionY'> & { priceLabel?: string; rankingLabel?: string }

const cover = { height: 111, borderTopLeftRadius: 16, borderTopRightRadius: 16 } as const
const badgeOverlay = { alignItems: 'flex-end', paddingHorizontal: 10, paddingVertical: 12 } as const

export function EventCard({ event, detail = false, href }: { event: CardEvent; detail?: boolean; clubHub?: boolean; href?: React.ComponentProps<typeof Link>['href'] }) {
  const chip = getEventStatusChip(event.status)
  const color = detail ? '#C9CF38' : '#605E64'
  const card = (
    <Card className="overflow-hidden rounded-2xl border border-[#e7e7e8]">
      <EventFlyerCover flyerUrl={event.flyerUrl} title={event.title} style={cover} flyerPositionY={event.flyerPositionY}
        gradient={{ colors: ['#e6e9a3', '#eef0c1'], locations: [0.019, 0.921], start: { x: 0, y: 1 }, end: { x: 1, y: 0 } }}
        overlayStyle={badgeOverlay}>
        <View pointerEvents="box-none">
          <Badge
            className={cn('rounded-lg px-2', detail ? 'py-[3px]' : 'py-1')}
            style={{ backgroundColor: chip.backgroundColor, borderColor: 'transparent' }}
            textClassName={cn('font-sans text-dark-900', detail && 'text-[12px] leading-4')}
          >
            {chip.label}
          </Badge>
        </View>
      </EventFlyerCover>
      <CardContent className="p-0">
        <View className={detail ? 'gap-2 px-4 py-4' : 'px-4 pt-3'}>
          <Text className={detail ? 'font-inter-600 text-base leading-6 text-dark-900' : 'font-inter-700 text-base leading-7 text-dark-900'}>{event.title}</Text>
          {!detail && <Text className="font-inter-500 text-body-sm leading-6 text-[#605e64]">{event.club}</Text>}
          <View className={detail ? 'gap-3' : 'pb-2'}>
            {(detail || !!event.locationName) && <View className="flex-row items-start gap-2">
              <LocationOnIcon size={24} color={color} />
              <Text className={`flex-1 font-inter-500 text-[#605e64] ${detail ? 'max-w-[279px] text-body-sm leading-5' : 'text-caption leading-6'}`}>
                {detail ? [event.club, event.locationName].filter(Boolean).join(' - ') : event.locationName}
              </Text>
            </View>}
            <View className="min-h-6 flex-row items-center gap-2">
              <CalendarTodayIcon size={24} color={color} />
              <Text className={`flex-1 font-inter-500 leading-6 text-[#605e64] ${detail ? 'text-body-sm' : 'text-caption'}`}>{event.dateLabel}</Text>
            </View>
            {detail && event.priceLabel && (
              <View className="min-h-6 flex-row items-center gap-2">
                <MoneyIcon size={24} color={color} />
                <Text className="flex-1 font-inter-500 text-body-sm leading-5 text-[#605e64]">{event.priceLabel}</Text>
              </View>
            )}
            {detail && event.rankingLabel && (
              <View className="min-h-6 flex-row items-center gap-2">
                <TrophyIcon size={24} color={color} />
                <Text className="flex-1 font-inter-500 text-body-sm leading-5 text-[#605e64]">{event.rankingLabel}</Text>
              </View>
            )}
          </View>
        </View>
        {!detail && <View className="flex-row items-center justify-between px-4 py-2">
          <Text className="font-inter-600 text-body-sm text-primary-600">Ver detalles</Text>
          <ArrowForwardIcon size={24} color={PRIMARY_600} />
        </View>}
      </CardContent>
    </Card>
  )
  return detail ? card : (
    <Link href={href ?? `/events/${event.id}`} asChild>
      <Pressable>{card}</Pressable>
    </Link>
  )
}
