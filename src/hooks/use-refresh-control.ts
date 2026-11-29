import { useCallback, useRef, useState } from 'react'

/** Pull-to-refresh helper — wrap screen data loaders and pass to `RefreshableScrollView`. */
export function useRefreshControl(onRefresh: () => Promise<void>) {
  const [refreshing, setRefreshing] = useState(false)
  const inFlight = useRef(false)

  const handleRefresh = useCallback(async () => {
    if (inFlight.current) return
    inFlight.current = true
    setRefreshing(true)
    try {
      await onRefresh()
    } finally {
      inFlight.current = false
      setRefreshing(false)
    }
  }, [onRefresh])

  return { refreshing, onRefresh: handleRefresh }
}
