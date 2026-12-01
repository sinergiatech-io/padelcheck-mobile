import { RegistrationList } from './RegistrationList'
import type { EventCategory } from '../types'

export function CategoryRegistrationsTab({ category }: { category: EventCategory }) {
  return <RegistrationList registrations={category.registrations} />
}
