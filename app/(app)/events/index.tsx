import { Skeleton } from '@/components/ui/skeleton'
import { router } from 'expo-router'
import { ActivityIndicator, Pressable, Text, View } from 'react-native'
import { ChevronRight, CircleX } from 'lucide-react-native'
import { Button } from '@/components/ui/button'
import { FigmaSearchField } from '@/components/ui/figma-search-field'
import { RefreshableScrollView } from '@/components/ui/refreshable-scroll-view'
import { LocationOnIcon } from '@/components/icons/TournamentCardIcons'
import { accessError, eventDisplay, useEventZone, useNearbyEvents } from '@/features/events/api/events.api'
import { EventCard } from '@/features/events/components/EventCard'
import { EventsListMobileHeader } from '@/features/events/components/EventsListMobileHeader'
import { useRefreshControl } from '@/hooks/use-refresh-control'
import { ROUTES } from '@/lib/constants'

const openLocation = () => router.push(ROUTES.eventLocation)

export default function EventsScreen() {
  const { account, profile, zone, search, setSearch } = useEventZone()
  const events = useNearbyEvents(account, zone, search)
  const permission = accessError(profile.error) ?? accessError(events.error)
  const { refreshing, onRefresh } = useRefreshControl(async () => {
    if (permission) return
    if (zone) await events.refresh()
    else await profile.refetch({ cancelRefetch: false })
  })
  const loading = !zone ? profile.isLoading : events.isLoading
  const searching = !!zone && !loading && !refreshing && (events.typing || events.isFetching)

  return (
    <View className="flex-1 bg-background">
      <EventsListMobileHeader />
      <RefreshableScrollView className="flex-1 bg-background" contentContainerClassName="flex-grow"
        keyboardShouldPersistTaps="handled" alwaysBounceVertical refreshing={refreshing} onRefresh={onRefresh}>
        <Pressable className="h-[53px] flex-row items-center justify-between border-b border-divider bg-surface px-4"
          accessibilityRole="button" onPress={openLocation}>
          <View className="min-w-0 flex-1 flex-row items-center gap-2">
            <LocationOnIcon size={20} color="#C9CF38" />
            <View className="min-w-0 flex-1">
              <Text numberOfLines={1} className="font-inter-600 text-body-sm text-dark-900">
                {zone?.localityName ?? 'Elegí tu ubicación'}
              </Text>
              {zone && zone.latitude == null && <Text className="font-sans text-caption text-dark-700">Cercanía aproximada</Text>}
            </View>
          </View>
          <ChevronRight size={20} color="#605E64" />
        </Pressable>
        <View className="gap-4 px-4 pb-24 pt-4">
          <FigmaSearchField accessibilityLabel="Buscar eventos" className="min-h-10 py-0" value={search}
            maxLength={100} editable={!!zone && !permission} onChangeText={setSearch} />
          {permission ? <Text accessibilityRole="alert" className="rounded-2xl bg-surface p-4">{permission}</Text> : (
            <>
              {loading && <Skeleton accessibilityLabel="Cargando eventos" className="gap-4">
                <View className="h-[275px] rounded-2xl bg-[#ddd]" />
                <View className="h-[275px] rounded-2xl bg-[#ddd]" />
              </Skeleton>}
              {searching && <ActivityIndicator size="large" color="#b6b5b7" accessibilityLabel="Buscando eventos" />}
              {!zone && !loading && <View className="gap-2 rounded-2xl border border-divider bg-surface p-4">
                {profile.isError ? (
                  <><Text accessibilityRole="alert">No pudimos cargar la ubicación de tu perfil.</Text>
                    <Button variant="ghost" onPress={onRefresh}>Reintentar</Button></>
                ) : <Text>Elegí una ubicación para ver eventos cercanos.</Text>}
                <Button variant="ghost" onPress={openLocation}>Elegir ubicación</Button>
              </View>}
              {zone && events.isError && <View className="gap-2 rounded-2xl border border-divider bg-surface p-4">
                <Text accessibilityRole="alert">No pudimos cargar los eventos.</Text>
                <Button variant="ghost" onPress={onRefresh}>Reintentar</Button>
              </View>}
              {events.data?.map(event => <EventCard key={event.id} event={eventDisplay(event)} />)}
              {zone && !searching && events.isSuccess && !events.data?.length && (
                <View className="min-h-[74px] items-center justify-center gap-0.5 rounded-2xl border border-[#ddd] bg-surface p-1">
                  <CircleX size={20} color="#605e64" />
                  <Text className="font-inter-500 text-sm text-[#605e64]">{search.trim() ? 'No se encontraron eventos' : 'Esperando eventos'}</Text>
                  <Text className="font-sans text-xs text-[#929195]">{search.trim() ? 'Intentá con otro nombre' : 'Aún no hay eventos en esta zona'}</Text>
                </View>
              )}
            </>
          )}
        </View>
      </RefreshableScrollView>
    </View>
  )
}
