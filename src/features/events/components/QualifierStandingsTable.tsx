import { Text, View } from 'react-native'
import { pairNames, standingsColumns, standingValues } from '@/features/club/events/match-fixture'
import type { QualifierZone } from '../api/category-qualifier.api'

type StandingRow = QualifierZone['standings'][number]

function StandingsHeaderRow() {
  return (
    <View className="flex-row items-center bg-[#fafaeb] py-2.5">
      <View className="min-w-0 flex-1 px-4">
        <Text className="font-inter-600 text-body-sm text-primary-600">Pareja</Text>
      </View>
      {standingsColumns.map(column => (
        <View
          key={column}
          className="w-[9%] max-w-[33px] shrink-0 items-center justify-center"
        >
          <Text className="font-inter-600 text-body-sm text-primary-600">{column}</Text>
        </View>
      ))}
    </View>
  )
}

function StandingsDataRow({ row }: { row: StandingRow }) {
  const names = pairNames(row.pair)
  return (
    <View
      className="flex-row items-center border-t border-[#e7e7e8]"
    >
      <View className="min-h-[75px] min-w-0 flex-1 justify-center pl-4 pr-1 py-2.5">
        {names.map((name, index) => (
          <Text key={index} className="font-inter-500 text-caption leading-4 text-dark-900">{name}</Text>
        ))}
      </View>
      {standingValues(row.standing).map((value, index) => (
        <View
          key={standingsColumns[index]}
          className="w-[9%] max-w-[33px] shrink-0 items-center justify-center"
        >
          <Text className="font-sans text-body-sm text-dark-900">{value}</Text>
        </View>
      ))}
    </View>
  )
}

export function QualifierStandingsTable({ rows }: { rows: StandingRow[] }) {
  return (
    <View className="w-full bg-surface">
      <StandingsHeaderRow />
      {rows.map(row => (
        <StandingsDataRow key={row.pair.id} row={row} />
      ))}
    </View>
  )
}
