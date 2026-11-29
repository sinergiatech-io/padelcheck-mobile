import { router } from 'expo-router'
import { Text, View } from 'react-native'
import { RegistrationLocationFields } from '@/features/auth/RegistrationLocationFields'
import { Button } from '@/components/ui/button'
import { RefreshableScrollView } from '@/components/ui/refreshable-scroll-view'
import { accessError, useEventZone } from '@/features/events/api/events.api'
import { LocationMobileHeader } from '@/features/events/components/LocationMobileHeader'
import { detectionMessage, useZoneDraft } from '@/features/events/hooks/use-zone-draft'
import { useRefreshControl } from '@/hooks/use-refresh-control'

type ZoneContext = ReturnType<typeof useEventZone>

function ZoneForm({ context }: { context: ZoneContext }) {
  const { model, state } = useZoneDraft(context.zone)
  const detecting = state.mode === 'detecting'
  const message = detectionMessage(state.problem)
  const { refreshing, onRefresh } = useRefreshControl(async () => {
    await Promise.all([
      context.profile.refetch({ cancelRefetch: false }),
      state.provinceStatus !== 'loading' && model.loadProvinces(),
      state.localityStatus !== 'loading' && model.loadLocalities(),
    ])
  })

  function finish(zone?: NonNullable<ZoneContext['zone']>) {
    context.setZone(zone)
    if (router.canGoBack()) router.back()
    else router.replace('/events')
  }

  const permission = accessError(context.profile.error)
  return (
    <RefreshableScrollView
      className="flex-1"
      contentContainerClassName="flex-grow gap-3 px-4 pb-24 pt-4"
      keyboardShouldPersistTaps="handled"
      alwaysBounceVertical
      refreshing={refreshing}
      onRefresh={onRefresh}
    >
      {permission ? <Text accessibilityRole="alert">{permission}</Text> : (
        <>
          {context.profile.isError && <View className="rounded-2xl bg-surface p-4">
            <Text accessibilityRole="alert">No pudimos cargar la ubicación del perfil.</Text>
            <Button variant="ghost" onPress={onRefresh}>Reintentar</Button>
          </View>}
          {context.legacy && <Text className="rounded-lg bg-surface p-3 text-sm">
            Ubicación anterior sin asociar: {context.legacy}. Elegí una zona del catálogo.
          </Text>}
          <Button variant="ghost" onPress={() => void model.detect(true)} disabled={detecting}>
            {detecting ? 'Detectando ubicación…' : 'Detectar mi ubicación'}
          </Button>
          {message && <Text accessibilityLiveRegion="polite" className="text-sm text-dark-700">{message}</Text>}
          <RegistrationLocationFields model={model} state={state} disabled={false} wizard />
          <Button className="h-12 rounded-lg" disabled={!state.selection || detecting}
            onPress={() => state.selection && finish(state.selection)}>Aplicar zona</Button>
          {context.profileZone && <Button variant="ghost" onPress={() => finish()}>Usar ubicación del perfil</Button>}
        </>
      )}
    </RefreshableScrollView>
  )
}

export default function EventsLocationScreen() {
  const context = useEventZone()
  return (
    <View className="flex-1 bg-background">
      <LocationMobileHeader />
      {context.profile.isLoading && !context.zone
        ? <Text accessibilityLiveRegion="polite" className="p-4">Cargando ubicación…</Text>
        : <ZoneForm context={context} />}
    </View>
  )
}
