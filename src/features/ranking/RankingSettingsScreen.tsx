import { useEffect, useRef, type ComponentRef } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { router, usePreventRemove } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/context/AuthContext'
import { ClubBottomNav } from '@/features/club/category-policy/ClubBottomNav'
import { Banner } from '@/features/club/events/division-ui'
import { StartupReady } from '@/features/startup/StartupReady'
import { masterModes, pointFields, useRankingSettings } from './ranking-api'
import { RankingHeader, RankingLoading, RankingShell } from './ranking-ui'

const home = '/club/settings' as const

function Editor({ clubId, userId }: { clubId: string; userId: string }) {
  const insets = useSafeAreaInsets()
  const { query, values, mode, invalid, mutation, canSave, setPoint, setMode, save } = useRankingSettings(clubId, userId)
  const busy = mutation.isPending
  const saveLabel = mutation.isError ? 'Reintentar' : 'Guardar cambios'
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null)
  useEffect(() => {
    if (mutation.isError || mutation.isSuccess) scroll.current?.scrollTo({ y: 0, animated: false })
  }, [mutation.isError, mutation.isSuccess])
  usePreventRemove(busy, () => {})

  return <>
    <RankingHeader title="Ranking y puntuación" disabled={busy} onBack={() => router.replace(home)} />
    <ScrollView ref={scroll} style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 24 }}>
      {query.isError ? <View className="gap-4">
        <Banner tone="error" title="No pudimos cargar la configuración" />
        <Button className="h-11 rounded-[8px]" onPress={() => void query.refetch()}>Reintentar</Button>
      </View> : !values ? <View className="mt-6"><RankingLoading>Cargando configuración...</RankingLoading></View> : <>
        {mutation.isError && <Banner tone="error" title="No pudimos guardar los cambios">Tus cambios siguen en el formulario.</Banner>}
        {mutation.isSuccess && <Banner tone="success" title="Cambios guardados" />}
        <View className="gap-2">
          <View className="flex-row flex-wrap items-baseline justify-between gap-x-3">
            <Text accessibilityRole="header" className="font-inter-600 text-lg leading-6">Tabla de puntos</Text>
            <Text className="font-inter-500 text-sm text-[#605e64]">{query.data?.pointsTableSource === 'CLUB_OVERRIDE' ? 'Personalizada' : 'Predeterminada'}</Text>
          </View>
          <Text className="font-inter-500 text-sm leading-5">Los cambios se aplican a las divisiones que finalicen después de guardar.</Text>
          <View className="mt-4 gap-2">
            {pointFields.map(([field, label]) => <View key={field} className="min-h-14 flex-row items-center justify-between gap-4">
              <Text className="flex-1 font-inter-500 text-sm">{label}</Text>
              <Input keyboardType="number-pad" value={values[field]} editable={!busy}
                accessibilityLabel={invalid.includes(field) ? label + ', valor inválido' : label}
                className={'h-14 w-[88px] rounded-lg px-4 ' + (invalid.includes(field) ? 'border-[#aa3030]' : 'border-[#929195]')}
                onChangeText={value => setPoint(field, value)} />
            </View>)}
          </View>
          {invalid.length > 0 && <Text accessibilityLiveRegion="polite" className="font-sans text-sm text-[#aa3030]">
            Ingresá números enteros entre 0 y 2147483647.
          </Text>}
        </View>
        <View className="gap-3">
          <Text accessibilityRole="header" className="font-inter-600 text-lg">Selección del Master</Text>
          {masterModes.map(([value, label, detail]) => <Pressable key={value} accessibilityRole="radio"
            accessibilityState={{ checked: mode === value, disabled: busy }} disabled={busy}
            onPress={() => setMode(value)} className="flex-row items-start gap-2">
            <View className={'mt-0.5 size-5 items-center justify-center rounded-full border ' + (mode === value ? 'border-[#777d00]' : 'border-[#929195]')}>
              {mode === value && <View className="size-2.5 rounded-full bg-[#777d00]" />}
            </View>
            <View className="flex-1 gap-0.5">
              <Text className="font-inter-600 text-sm">{label}</Text>
              <Text className="font-sans text-xs leading-4 text-[#605e64]">{detail}</Text>
            </View>
          </Pressable>)}
        </View>
      </>}
    </ScrollView>
    {!!values && !query.isError && <View className="px-4 pb-6 pt-4">
      <Button className={`h-12 rounded-[8px] ${!canSave && !busy ? 'bg-[#eef0c1] disabled:opacity-100' : ''}`}
        accessibilityLabel={saveLabel} disabled={!canSave} loading={busy} loadingLabel="Guardando…" onPress={save}>
        {!canSave && !busy ? <Text className="font-inter-500 text-sm text-[#605e64]">{saveLabel}</Text> : saveLabel}
      </Button>
    </View>}
    <ClubBottomNav onDashboard={() => router.replace('/dashboard')} onClub={() => router.replace(home)} busy={busy} bottomInset={insets.bottom} />
  </>
}

export function RankingSettingsScreen() {
  const { user, destination, phase } = useAuth()
  const context = destination?.kind === 'club'
    ? user?.accessContexts?.find(item => item.activity === 'CLUB' && item.clubId === destination.clubId) : undefined
  const clubId = context?.clubId

  return <StartupReady>
    <RankingShell>
      {phase === 'ready' && user && clubId && context.permissions?.includes('MANAGE_CLUB_SETTINGS')
        ? <Editor key={user.userId + ':' + clubId} clubId={clubId} userId={user.userId} />
        : <>
          <RankingHeader title="Ranking y puntuación" onBack={() => router.replace(home)} />
          <Text accessibilityRole="alert" className="p-4 font-sans text-sm">No tenés permiso para gestionar la configuración de este club.</Text>
        </>}
    </RankingShell>
  </StartupReady>
}
