import { useRouter } from 'expo-router'
import { useCallback, useEffect, useRef, type ComponentRef } from 'react'
import { Pressable, ScrollView, Text } from 'react-native'
import { cn } from '@/lib/utils'
import { CATEGORY_TABS, CATEGORY_TAB_LABELS, eventCategoryTabPath } from '../category-routes'
import type { CategoryTab } from '../types'
import { CategoryTabIcon } from './CategoryTabIcons'

type CategoryTabsProps = {
  eventId: string
  categoryId: string
  activeTab: CategoryTab
}

export function CategoryTabs({ eventId, categoryId, activeTab }: CategoryTabsProps) {
  const router = useRouter()
  return <CategoryTabBar activeTab={activeTab} onSelect={tab => router.replace(eventCategoryTabPath(eventId, categoryId, tab))} />
}

export function CategoryTabBar({ activeTab, onSelect }: { activeTab: CategoryTab; onSelect: (tab: CategoryTab) => void }) {
  const tabs = useRef<ComponentRef<typeof ScrollView>>(null)
  const revealBracketTab = useCallback(() => {
    if (activeTab === 'cuadros') tabs.current?.scrollToEnd({ animated: false })
  }, [activeTab])
  useEffect(revealBracketTab, [revealBracketTab])

  return (
    <ScrollView
      ref={tabs}
      onContentSizeChange={revealBracketTab}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ flexGrow: 0 }}
      className="border-t border-b border-[#b6b5b7] bg-surface"
    >
      {CATEGORY_TABS.map((tab) => {
        const isActive = tab === activeTab
        const iconColor = isActive ? '#B7BC33' : '#605E64'
        return (
          <Pressable
            key={tab}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            onPress={() => {
              if (!isActive) onSelect(tab)
            }}
            className={cn(
              'h-[57px] flex-row items-center gap-1.5 px-1.5 py-4',
              isActive ? 'border-b border-primary-600 bg-[#FAFAEB]' : 'bg-surface',
            )}
          >
            <CategoryTabIcon tab={tab} size={20} color={iconColor} />
            <Text
              className={cn(
                'font-sans text-body-sm leading-6',
                isActive ? 'font-inter-600 text-primary-600' : 'font-medium text-[#605e64]',
              )}
            >
              {CATEGORY_TAB_LABELS[tab]}
            </Text>
          </Pressable>
        )
      })}
    </ScrollView>
  )
}
