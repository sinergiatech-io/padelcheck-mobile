import { useEffect, useState } from 'react'
import { AccessibilityInfo, Animated, Easing, type ViewProps } from 'react-native'
import { cssInterop } from 'nativewind'

const PulseView = cssInterop(Animated.View, { className: 'style' })
const halfPulse = Easing.bezier(0.4, 0, 0.6, 1)
const pulseEasing = (t: number) => t < 0.5 ? halfPulse(t * 2) / 2 : 0.5 + halfPulse(t * 2 - 1) / 2

export function Skeleton({ style, ...props }: ViewProps) {
  const [{ progress, opacity }] = useState(() => {
    const progress = new Animated.Value(0)
    return { progress, opacity: progress.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0.5, 1] }) }
  })

  useEffect(() => {
    let active = true
    let receivedChange = false
    let pulsing = false
    const pulse = Animated.loop(Animated.timing(progress, {
      toValue: 1, duration: 2000, easing: pulseEasing, useNativeDriver: true, isInteraction: false,
    }))
    const update = (reduceMotion: boolean) => {
      const shouldPulse = !reduceMotion
      if (!active || pulsing === shouldPulse) return
      pulsing = shouldPulse
      if (pulsing) pulse.start()
      else {
        pulse.stop()
        pulse.reset()
      }
    }
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', value => {
      receivedChange = true
      update(value)
    })
    // Stay static until the preference is known; a live change supersedes the initial read.
    void AccessibilityInfo.isReduceMotionEnabled().then(value => {
      if (!receivedChange) update(value)
    }, () => { /* Leave the placeholder static if the preference is unavailable. */ })

    return () => {
      active = false
      subscription.remove()
      pulse.stop()
      pulse.reset()
    }
  }, [progress])

  return <PulseView {...props} style={[style, { opacity }]} />
}
