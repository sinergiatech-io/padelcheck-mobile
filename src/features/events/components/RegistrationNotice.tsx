import { CircleX, Clock } from 'lucide-react-native'
import { Text, View } from 'react-native'

type Tone = 'info' | 'warning' | 'closed' | 'error'
const colors: Record<Tone, [string, string, string]> = {
  info: ['#bdd5ff', '#eaf2fe', '#387cf6'],
  warning: ['#ffd99b', '#fdf5e7', '#df900a'],
  closed: ['#e7e7e8', '#f7f7f7', '#605e64'],
  error: ['#ffbfc0', '#fdecec', '#d93e3e'],
}

export function RegistrationNotice({ tone, title, detail }: { tone: Tone; title: string; detail: string }) {
  const Icon = tone === 'info' ? Clock : CircleX
  const [borderColor, backgroundColor, color] = colors[tone]
  return (
    <View accessibilityLiveRegion="polite" className="flex-row items-center gap-4 rounded-lg border p-3" style={{ borderColor, backgroundColor }}>
      <Icon size={16} color={color} />
      <View className="flex-1">
        <Text className="font-inter-600 text-body-sm text-dark-900">{title}</Text>
        <Text className="font-sans text-caption text-dark-700">{detail}</Text>
      </View>
    </View>
  )
}
