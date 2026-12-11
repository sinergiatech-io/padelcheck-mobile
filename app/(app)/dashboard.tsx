import { useCallback, useRef } from 'react'
import { router, useFocusEffect } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { ChevronRight } from 'lucide-react-native'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Button } from '@/components/ui/button'
import { RefreshableScrollView } from '@/components/ui/refreshable-scroll-view'
import { useAuth } from '@/context/AuthContext'
import { ClubAccountButton } from '@/features/auth/ClubAccountButton'
import { findClubMembership } from '@/features/auth/access-destination'
import { Banner } from '@/features/auth/RegisterShell'
import { ClubDashboardOverview } from '@/features/club/dashboard/ClubDashboardOverview'
import { DashboardIcon } from '@/features/club/dashboard/DashboardIcon'
import { dashboardDate } from '@/features/club/dashboard/club-dashboard-overview'
import { useClubDashboard } from '@/features/club/dashboard/use-club-dashboard'
import { useManualRefresh } from '@/features/club/events/EventShell'
import { ApiError } from '@/lib/api-client'
import type { AccessContextSummary } from '@/types/auth'

export default function DashboardScreen() {
  const { destination, user } = useAuth()
  if (destination?.kind !== 'club') return null
  const clubId = destination.clubId
  const context = findClubMembership(user?.accessContexts, clubId)
  return <SafeAreaView edges={['top']} style={styles.safe}>
    <StatusBar style="light" />
    <View style={styles.header}>
      <Text accessibilityRole="header" className="font-inter-700 text-[#fefefe]" style={styles.title}>Dashboard</Text>
      <ClubAccountButton />
    </View>
    {user && context
      ? <ClubDashboard key={JSON.stringify([user.userId, clubId, context.membershipId])} clubId={clubId} userId={user.userId}
          context={context} clubName={user.activeClub?.clubId === clubId ? user.activeClub.name : undefined} />
      : <View style={[styles.body, styles.content]}><Banner title="El contexto del club no está disponible." /></View>}
  </SafeAreaView>
}

function ClubDashboard({ clubId, userId, context, clubName }: {
  clubId: string; userId: string; context: AccessContextSummary; clubName?: string
}) {
  const dashboard = useClubDashboard(clubId, userId, context)
  const refresh = useManualRefresh(dashboard.refresh)
  const showCreate = dashboard.eventCount === 0 && dashboard.canCreate
  const canRefresh = context.permissions?.some(permission => permission === 'MANAGE_TOURNAMENTS' || permission === 'VIEW_BILLING')
  const firstFocus = useRef(true)
  const latestRefresh = useRef(dashboard.refresh)
  latestRefresh.current = dashboard.refresh
  useFocusEffect(useCallback(() => {
    if (firstFocus.current) { firstFocus.current = false; return }
    void latestRefresh.current()
  }, []))
  const detailsForbidden = dashboard.details.error instanceof ApiError && [401, 403].includes(dashboard.details.error.status)
  const content = <>
    <View style={styles.overviewHeader}>
      <View style={styles.intro}>
        {clubName && <Text className="font-inter-700" style={styles.clubName}>{clubName.toUpperCase()}</Text>}
        <Text className="font-inter-700" style={styles.overviewTitle}>Tu club hoy</Text>
        <Text className="font-sans" style={styles.label}>{dashboardDate(new Date()).label}</Text>
      </View>
      {dashboard.effectivePlan && <Pressable accessibilityRole="link"
        accessibilityLabel={`Plan ${dashboard.effectivePlan.planCode} activo. Ver límites del plan`}
        style={styles.plan} onPress={() => router.push('/club/plan')}>
        <Text className="font-inter-600" style={styles.planText}>Plan {dashboard.effectivePlan.planCode}</Text>
        <ChevronRight size={15} color="#605e64" />
      </Pressable>}
    </View>
    {dashboard.loading && dashboard.eventList === undefined &&
      <Banner tone="info" icon={<DashboardIcon name="clock" />} title="Estamos cargando los datos de tu club." />}
    {dashboard.failed && <>
      <Banner icon={<DashboardIcon name="error" />} title="No pudimos actualizar los datos del club." />
      <Button variant="secondary" disabled={dashboard.fetching || refresh.refreshing} onPress={refresh.onRefresh}>Reintentar</Button>
    </>}
    {dashboard.eventCount === 0 && <View style={styles.empty}>
      <DashboardIcon name="trophy" />
      <Text className="font-inter-500 text-[#605e64]" style={styles.label}>{dashboard.showWelcome ? 'Tu club ya está listo.' : 'Todavía no hay torneos.'}</Text>
      {showCreate && <Text className="font-sans text-[#929195]" style={styles.caption}>Creá tu primer torneo para empezar.</Text>}
    </View>}
    {dashboard.eventList && dashboard.eventList.length > 0 && <ClubDashboardOverview events={dashboard.eventList}
      canOperate={dashboard.canCreate} details={dashboard.details.isError ? undefined : dashboard.details.data}
      loading={dashboard.details.isPending} failed={dashboard.details.isError} forbidden={detailsForbidden}
      retry={() => void dashboard.details.refetch()} />}
  </>

  return <View style={styles.body}>
    {canRefresh
      ? <RefreshableScrollView contentContainerStyle={styles.content} alwaysBounceVertical {...refresh}>{content}</RefreshableScrollView>
      : <ScrollView contentContainerStyle={styles.content}>{content}</ScrollView>}
    {showCreate && <View style={styles.footer}>
      <Button style={styles.button} leftIcon={<DashboardIcon name="add" />} onPress={() => router.push('/club/events/new')}>
        Crear torneo
      </Button>
    </View>}
  </View>
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#120f18' },
  body: { flex: 1, backgroundColor: '#f6f6f6' },
  header: { minHeight: 48, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 20, lineHeight: 28 },
  content: { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 24, gap: 20 },
  overviewHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  intro: { flex: 1, minWidth: 0, gap: 4 },
  clubName: { fontSize: 11, lineHeight: 15, letterSpacing: 1, color: '#605e64' },
  overviewTitle: { fontSize: 28, lineHeight: 35, letterSpacing: -.5, color: '#120f18' },
  plan: { flexShrink: 0, flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingHorizontal: 11, gap: 3,
    borderRadius: 99, borderWidth: 1, borderColor: '#dfdde3', backgroundColor: '#fefefe' },
  planText: { fontSize: 12, color: '#120f18' },
  empty: { minHeight: 90, alignItems: 'center', justifyContent: 'center', paddingVertical: 4, gap: 2, borderWidth: 1, borderColor: '#dfdfdf', borderRadius: 16, backgroundColor: '#fefefe' },
  label: { fontSize: 14, lineHeight: 20, color: '#605e64' },
  caption: { width: 167, fontSize: 12, lineHeight: 16 },
  footer: { paddingHorizontal: 16, paddingBottom: 16 },
  button: { height: 48, borderRadius: 8, flexDirection: 'row', gap: 8 },
})
