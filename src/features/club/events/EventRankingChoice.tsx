import { Pressable, Text, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'

const RADIO_RING =
  'M12 2C6.48 2 2 6.48 2 12C2 17.52 6.48 22 12 22C17.52 22 22 17.52 22 12C22 6.48 17.52 2 12 2ZM12 20C7.58 20 4 16.42 4 12C4 7.58 7.58 4 12 4C16.42 4 20 7.58 20 12C20 16.42 16.42 20 12 20Z'
const RADIO_DOT =
  'M12 17C14.7614 17 17 14.7614 17 12C17 9.23858 14.7614 7 12 7C9.23858 7 7 9.23858 7 12C7 14.7614 9.23858 17 12 17Z'

export function EventRankingChoice({ value, onChange, locked = false }: {
  value: boolean
  onChange: (value: boolean) => void
  locked?: boolean
}) {
  return <View style={{ gap: 8 }}>
    <Text className="font-inter-600 text-base leading-6 text-[#100e16]">Ranking anual</Text>
    <RankingOption label="Suma puntos" selected={value} locked={locked} onSelect={() => onChange(true)} />
    <RankingOption label="No suma puntos" selected={!value} locked={locked} onSelect={() => onChange(false)} />
    <Text className="font-inter-500 text-sm leading-5 text-[#605e64]">
      {locked ? 'Quedó fija al abrir la inscripción.' : 'Se puede cambiar hasta abrir la inscripción.'}
    </Text>
  </View>
}

function RankingOption({ label, selected, locked, onSelect }: {
  label: string
  selected: boolean
  locked: boolean
  onSelect: () => void
}) {
  const color = selected ? '#B7BC33' : '#605E64'
  return <Pressable accessibilityRole="radio" accessibilityState={{ checked: selected, disabled: locked }}
    disabled={locked} onPress={onSelect}
    style={{ height: 48, borderRadius: 8, paddingLeft: 16, flexDirection: 'row', alignItems: 'center',
      justifyContent: 'space-between', backgroundColor: selected ? '#fafaeb' : '#f5f5f5', opacity: locked ? 0.56 : 1 }}>
    <Text className="font-inter-500 text-sm leading-5 text-[#120f18]">{label}</Text>
    <View style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
        <Path d={RADIO_RING} fill={color} />
        {selected && <Path d={RADIO_DOT} fill={color} />}
      </Svg>
    </View>
  </Pressable>
}
