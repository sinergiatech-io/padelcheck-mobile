import type { ReactNode } from 'react'
import { View } from 'react-native'
import { RefreshableScrollView } from '@/components/ui/refreshable-scroll-view'
import { canOpenEventEnrollment } from '../api/events.api'
import { EnrollmentModalProvider } from '../context/EnrollmentModalContext'
import type { CategoryTab, PlayerEventCategory, PlayerEventDetail } from '../types'
import { CategoryEnrollFab } from './CategoryEnrollFab'
import { EnrollmentAvailabilityModal } from './EnrollmentAvailabilityModal'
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
  children: ReactNode
}

export function CategoryScreenShell({ event, category, activeTab, refreshing, onRefresh, children }: CategoryScreenShellProps) {
  const canEnroll = activeTab === 'inscripciones' && canOpenEventEnrollment(event, category)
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
          refreshing={refreshing}
          onRefresh={onRefresh}
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: canEnroll ? categoryEnrollFabScrollPadding() : 24 }}
        >
          {children}
        </RefreshableScrollView>

        {canEnroll && <CategoryEnrollFab eventId={event.id} categoryId={category.id} />}
        {canEnroll && <EnrollmentAvailabilityModal categoryName={category.name} />}
      </View>
    </EnrollmentModalProvider>
  )
}
