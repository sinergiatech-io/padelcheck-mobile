import { Image, Text, View } from 'react-native'
import { SvgUri } from 'react-native-svg'
import type { FixtureMatch } from '@/features/club/events/match-fixture'
import { bracketMatchCard } from '../category-bracket'
import { BRACKET_CARD_HEIGHT, BRACKET_CARD_WIDTH, BRACKET_SCORE_ROW_HEIGHT } from './bracket-layout.constants'

const calendar = require('@/assets/category-matches/calendar.svg')
const clock = require('@/assets/category-matches/clock.svg')
const pin = require('@/assets/category-matches/pin.svg')

function DetailIcon({ source }: { source: number }) {
  return <SvgUri uri={Image.resolveAssetSource(source)?.uri ?? null} />
}

export function BracketMatchCard({ match, guest }: { match: FixtureMatch; guest?: boolean }) {
  const { rows, schedule, location, status } = bracketMatchCard(match)
  return (
    <View className="overflow-hidden rounded-2xl border border-[#676767] bg-surface" style={{ width: BRACKET_CARD_WIDTH, height: BRACKET_CARD_HEIGHT }}>
      {rows.map(row => (
        <View key={row.side} className="flex-row border-b border-[#676767]" style={{ height: BRACKET_SCORE_ROW_HEIGHT }}>
          <View className="flex-1 justify-center px-2">
            {row.names.map((name, index) => (
              <Text key={index} numberOfLines={1} className={`text-body-sm leading-5 ${row.winner ? 'font-inter-600 text-[#8f9328]' : 'font-inter-500 text-dark-900'}`}>
                {name}
              </Text>
            ))}
          </View>
          {row.scores.map(({ score, won }, index) => (
            <View key={index} className="w-7 items-center justify-center border-l border-[#676767]">
              <Text className={`text-body-sm text-dark-900 ${won ? 'font-inter-600' : 'font-inter-500'}`}>{score ?? '–'}</Text>
            </View>
          ))}
        </View>
      ))}
      <View className="gap-1 px-2 py-2">
        <View className="flex-row items-center gap-2">
          <DetailIcon source={calendar} />
          {schedule && (
            <>
              <Text className="font-inter-500 text-body-sm text-[#676767]">{schedule.date}</Text>
              <DetailIcon source={clock} />
              <Text className="font-inter-500 text-body-sm text-[#676767]">{schedule.time}</Text>
            </>
          )}
          {guest && !schedule && <Text className="font-inter-500 text-body-sm text-[#676767]">Horario a confirmar</Text>}
          {status && <Text className={schedule ? 'font-inter-500 text-caption text-[#676767]' : 'font-inter-500 text-body-sm text-[#676767]'}>{status}</Text>}
        </View>
        {!!location && (
          <View className="flex-row items-center gap-2">
            <DetailIcon source={pin} />
            <Text numberOfLines={1} className="flex-1 font-inter-500 text-body-sm text-[#676767]">{location}</Text>
          </View>
        )}
      </View>
    </View>
  )
}
