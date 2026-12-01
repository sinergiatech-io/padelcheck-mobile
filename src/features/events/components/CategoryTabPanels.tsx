import { CategoryBracketsTab } from '@/features/events/components/CategoryBracketsTab'
import { CategoryQualifierTab } from '@/features/events/components/CategoryQualifierTab'
import { RegistrationList } from './RegistrationList'
import type { EventCategory } from '../types'

export function CategoryRegistrationsTab({ category }: { category: EventCategory }) {
  return <RegistrationList registrations={category.registrations} />
}

export function CategoryQualifierTabPanel({ category }: { category: EventCategory }) {
  return <CategoryQualifierTab zones={category.qualifierZones} />
}

export function CategoryBracketsTabPanel({ category }: { category: EventCategory }) {
  return <CategoryBracketsTab rounds={category.bracketRounds} />
}
