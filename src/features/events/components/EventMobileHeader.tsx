import { Platform, Pressable, StatusBar as RNStatusBar, StyleSheet, Text, View } from 'react-native'
import { router } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { ArrowBackIcon } from '@/components/icons/NavigationIcons'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

/** Mismo token que `dark-900` — color sólido inline para que Android pinte bien bajo la status bar. */
const HEADER_BG = '#120F18'

type EventMobileHeaderProps = {
  /** Destino del botón volver. Por defecto: listado de eventos. */
  backHref?: string
  title: string
}

export function EventMobileHeader({ backHref = '/events', title }: EventMobileHeaderProps) {
  const insets = useSafeAreaInsets()

  const statusBarFallback = Platform.OS === 'android' ? (RNStatusBar.currentHeight ?? 0) : 0
  const topInset = Math.max(insets.top, statusBarFallback)

  return (
    <View style={styles.headerRoot}>
      <StatusBar style="light" />
      {/* Relleno explícito: el paddingTop + className a veces deja franja negra del window detrás de la status bar */}
      <View style={[styles.statusFill, { height: topInset }]} />
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Volver"
          className="h-10 w-10 items-center justify-center"
          hitSlop={2}
          onPress={() => {
            if (router.canGoBack()) {
              router.back()
              return
            }
            router.replace(backHref)
          }}
        >
          <ArrowBackIcon size={20} color="#FFFFFF" />
        </Pressable>
        <Text accessibilityRole="header" className="flex-1 font-inter-700 text-xl leading-7 text-surface" numberOfLines={1}>
          {title}
        </Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  headerRoot: {
    backgroundColor: HEADER_BG,
  },
  statusFill: {
    backgroundColor: HEADER_BG,
    width: '100%',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    minHeight: 56,
    backgroundColor: HEADER_BG,
  },
})
