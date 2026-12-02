import { CalendarDays, Clock, MapPin } from 'lucide-react-native'
import { Text, View } from 'react-native'
import type { FixtureMatch } from '@/features/club/events/match-fixture'
import { qualifierMatch } from '../category-qualifier'

function TeamNames({ names, winner, away = false }: { names: string[]; winner: boolean; away?: boolean }) {
  return (
    <View className={`min-w-0 flex-1 ${away ? 'items-end' : ''}`}>
      <View>
        {names.map((name, index) => (
          <Text key={index} className={`font-inter-600 text-body-sm leading-5 ${winner ? 'text-[#8f9328]' : 'text-dark-900'}`}>
            {name}
          </Text>
        ))}
      </View>
    </View>
  )
}

export function QualifierMatchCard({ match, guest }: { match: FixtureMatch; guest?: boolean }) {
  const card = qualifierMatch(match)
  return (
    <View className="rounded-2xl border border-[#e7e7e8] bg-surface px-6 pb-6 pt-4">
      <View className="flex-row items-start gap-2">
        <TeamNames names={card.home} winner={card.homeWon} />
        <View className="max-w-[42%] items-center">
          <Text className="font-sans text-caption text-dark-900">vs</Text>
          {card.score ? (
            <Text accessibilityLabel={card.status + ': ' + card.score} className="mt-1 text-center font-inter-600 text-body-sm text-dark-900">
              {card.score}
            </Text>
          ) : null}
          {(match.status !== 'FINISHED' || !card.score) && (
            <Text className="mt-1 text-center font-sans text-caption text-dark-900">{card.status}</Text>
          )}
        </View>
        <TeamNames names={card.away} winner={card.awayWon} away />
      </View>
      <View className="mt-6 gap-2">
        <View className="flex-row flex-wrap items-center gap-2">
          <View className="flex-row items-center gap-2">
            <CalendarDays size={16} color="#6b7280" />
            <Text className="font-sans text-body-sm text-[#6b7280]">{card.schedule?.date ?? (guest ? 'Horario a confirmar' : 'A confirmar por el club')}</Text>
          </View>
          {card.schedule && (
            <View className="flex-row items-center gap-2">
              <Clock size={16} color="#6b7280" />
              <Text className="font-sans text-body-sm text-[#6b7280]">{card.schedule.time}</Text>
            </View>
          )}
        </View>
        {card.location ? (
          <View className="flex-row items-center gap-2">
            <MapPin size={16} color="#6b7280" />
            <Text className="flex-1 font-sans text-body-sm text-[#6b7280]">{card.location}</Text>
          </View>
        ) : null}
      </View>
    </View>
  )
}
