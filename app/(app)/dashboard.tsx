import { router } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Button } from '@/components/ui/button'
import { RefreshableScrollView } from '@/components/ui/refreshable-scroll-view'
import { useAuth } from '@/context/AuthContext'
import { ClubAccountButton } from '@/features/auth/ClubAccountButton'
import { findClubMembership } from '@/features/auth/access-destination'
import { Banner } from '@/features/auth/RegisterShell'
import { DashboardIcon } from '@/features/club/dashboard/DashboardIcon'
import { useClubDashboard } from '@/features/club/dashboard/use-club-dashboard'
import { useManualRefresh } from '@/features/club/events/EventShell'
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
      ? <ClubDashboard key={JSON.stringify([user.userId, clubId, context.membershipId])} clubId={clubId} userId={user.userId} context={context} />
      : <View style={[styles.body, styles.content]}><Banner title="El contexto del club no está disponible." /></View>}
  </SafeAreaView>
}

function ClubDashboard({ clubId, userId, context }: { clubId: string; userId: string; context: AccessContextSummary }) {
  const dashboard = useClubDashboard(clubId, userId, context)
  const refresh = useManualRefresh(dashboard.refresh)
  const showCreate = dashboard.eventCount === 0 && dashboard.canCreate
  const canRefresh = context.permissions?.some(permission => permission === 'MANAGE_TOURNAMENTS' || permission === 'VIEW_BILLING')
  const content = <>
    {dashboard.effectivePlan && <Pressable accessibilityRole="link"
      accessibilityLabel={`Plan ${dashboard.effectivePlan.planCode} activo. Ver límites del plan`}
      onPress={() => router.push('/club/plan')}>
      <Banner tone="success" icon={<DashboardIcon name="check" />} title={`Plan ${dashboard.effectivePlan.planCode} activo`} />
    </Pressable>}
    {dashboard.loading && <Banner tone="info" icon={<DashboardIcon name="clock" />} title="Estamos cargando los datos de tu club." />}
    {dashboard.failed && <>
      <Banner icon={<DashboardIcon name="error" />} title="No pudimos actualizar los datos del club." />
      <Button variant="secondary" disabled={dashboard.fetching || refresh.refreshing} onPress={refresh.onRefresh}>Reintentar</Button>
    </>}
    {dashboard.eventCount === 0 && <View style={[styles.empty, dashboard.effectivePlan && !dashboard.loading && !dashboard.failed && styles.emptyWithPlan]}>
      <DashboardIcon name="trophy" />
      <Text className="font-inter-500 text-[#605e64]" style={styles.label}>{dashboard.showWelcome ? 'Tu club ya está listo.' : 'Todavía no hay torneos.'}</Text>
      {showCreate && <Text className="font-sans text-[#929195]" style={styles.caption}>Creá tu primer torneo para empezar.</Text>}
    </View>}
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
  content: { paddingHorizontal: 16, paddingTop: 27, paddingBottom: 16, gap: 16 },
  empty: { minHeight: 90, alignItems: 'center', justifyContent: 'center', paddingVertical: 4, gap: 2, borderWidth: 1, borderColor: '#dfdfdf', borderRadius: 16, backgroundColor: '#fefefe' },
  emptyWithPlan: { marginTop: 30 },
  label: { fontSize: 14, lineHeight: 20 },
  caption: { width: 167, fontSize: 12, lineHeight: 16 },
  footer: { paddingHorizontal: 16, paddingBottom: 16 },
  button: { height: 48, borderRadius: 8, flexDirection: 'row', gap: 8 },
})
