import { Image } from 'react-native'
import { SvgUri } from 'react-native-svg'

const icons = {
  add: require('@/assets/club-dashboard/add.svg'),
  check: require('@/assets/club-dashboard/check.svg'),
  clock: require('@/assets/club-dashboard/clock.svg'),
  error: require('@/assets/club-dashboard/error.svg'),
  trophy: require('@/assets/club-dashboard/trophy.svg'),
  warning: require('@/assets/club-dashboard/warning.svg'),
}

export function DashboardIcon({ name }: { name: keyof typeof icons }) {
  const size = name === 'add' || name === 'trophy' ? 24 : 20
  return <SvgUri uri={Image.resolveAssetSource(icons[name])?.uri ?? null} width={size} height={size} />
}
