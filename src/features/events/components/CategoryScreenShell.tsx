import type { ReactNode } from 'react'
import { View } from 'react-native'
import { RefreshableScrollView } from '@/components/ui/refreshable-scroll-view'
import type { useCategoryMatches } from '../api/category-matches.api'
import type { useCategoryQualifier } from '../api/category-qualifier.api'
import { canOpenEventEnrollment } from '../api/events.api'
import { registrationAccessDenied, type useDivisionEntries } from '../api/registration.api'
import { EnrollmentModalProvider } from '../context/EnrollmentModalContext'
import { divisionState } from '../registration-state'
import type { CategoryTab, PlayerEventCategory, PlayerEventDetail } from '../types'
import { CategoryBracketsTab } from './CategoryBracketsTab'
import { CategoryEnrollFab } from './CategoryEnrollFab'
import { CategoryMatchesTab } from './CategoryMatchesTab'
import { CategoryQualifierTab } from './CategoryQualifierTab'
import { CategoryRegistrationPanel } from './CategoryRegistrationPanel'
import { EnrollmentModal } from './EnrollmentModal'
import { categoryEnrollFabScrollPadding } from './category-enroll-fab.constants'
import { CategorySelector } from './CategorySelector'
import { CategoryTabs } from './CategoryTabs'
import { EventMobileHeader } from './EventMobileHeader'

type CategoryScreenShellProps = {
  event: PlayerEventDetail
  category: PlayerEventCategory
  activeTab?: CategoryTab
  refreshing: boolean
  onRefresh: () => void
  entries: ReturnType<typeof useDivisionEntries>
  matches: ReturnType<typeof useCategoryMatches>
  publishedMatches: boolean
  qualifier: ReturnType<typeof useCategoryQualifier>
  bracket: ReturnType<typeof useCategoryMatches>
  publishedResults: boolean
  detailError: unknown
  children: ReactNode
}

export function CategoryScreenShell({ event, category, activeTab, refreshing, onRefresh, entries, matches, publishedMatches, qualifier, bracket, publishedResults, detailError, children }: CategoryScreenShellProps) {
  const registrationTab = activeTab === 'inscripciones'
  const matchesTab = activeTab === 'partidos'
  const qualifierTab = activeTab === 'clasificatoria'
  const bracketsTab = activeTab === 'cuadros'
  const paddingTop = bracketsTab ? 8 : matchesTab ? 12 : qualifierTab ? 24 : 16
  const state = divisionState(event, category, entries.data)
  const canEnroll = registrationTab && !registrationAccessDenied(entries.error) && state.kind !== 'full'
    && !entries.data?.some(entry => entry.isOwn) && canOpenEventEnrollment(event, category)
  return (
    <EnrollmentModalProvider>
      <View className="flex-1 overflow-visible bg-[#f7f7f7]">
        <EventMobileHeader title={event.title} backHref={`/events/${event.id}`} />

        <View className="bg-surface">
          <CategorySelector event={event} category={category} activeTab={activeTab ?? 'inscripciones'} />
          {activeTab && <CategoryTabs eventId={event.id} categoryId={category.id} activeTab={activeTab} />}
        </View>

        <RefreshableScrollView
          className="flex-1"
          keyboardShouldPersistTaps="handled"
          alwaysBounceVertical
          directionalLockEnabled={bracketsTab}
          nestedScrollEnabled={bracketsTab}
          refreshing={refreshing}
          onRefresh={onRefresh}
          contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 16, paddingTop: registrationTab ? 24 : paddingTop, paddingBottom: canEnroll ? categoryEnrollFabScrollPadding() : 24 }}
        >
          {registrationTab && <CategoryRegistrationPanel event={event} category={category} entries={entries} detailError={detailError} onRetry={onRefresh} />}
          {matchesTab && <CategoryMatchesTab query={matches} published={publishedMatches} detailError={detailError} refreshing={refreshing} onRetry={onRefresh} />}
          {qualifierTab && <CategoryQualifierTab query={qualifier} published={publishedResults} detailError={detailError} onRetry={onRefresh} />}
          {bracketsTab && <CategoryBracketsTab query={bracket} published={publishedResults} detailError={detailError} onRetry={onRefresh} />}
          {children}
        </RefreshableScrollView>

        {canEnroll && <CategoryEnrollFab waitlist={state.kind === 'waitlist'} />}
        {registrationTab && <EnrollmentModal eventId={event.id} categoryId={category.id} waitlist={state.kind === 'waitlist'} />}
      </View>
    </EnrollmentModalProvider>
  )
}
