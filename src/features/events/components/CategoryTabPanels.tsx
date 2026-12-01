import { CategoryBracketsTab } from '@/features/events/components/CategoryBracketsTab'
import { RegistrationList } from './RegistrationList'
import type { EventCategory } from '../types'

export function CategoryRegistrationsTab({ category }: { category: EventCategory }) {
  return <RegistrationList registrations={category.registrations} />
}

export function CategoryBracketsTabPanel({ category }: { category: EventCategory }) {
  return <CategoryBracketsTab rounds={category.bracketRounds} />
}
