import { z } from 'zod'

const category = z.object({
  eventId: z.string().uuid(), eventName: z.string(),
  divisionId: z.string().uuid(), divisionName: z.string(),
})
const count = z.number().int().nonnegative().safe()

export const dashboardSchema = z.object({
  clubId: z.string().uuid(),
  today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  pending: z.object({ category, unscheduledCount: count.min(1) }).nullish(),
  capacity: z.object({ category, confirmedCount: count, maxPairs: count.min(1) }).nullish(),
  agenda: z.array(z.object({
    category, matchId: z.string().uuid(), scheduledAt: z.string().datetime({ offset: true }),
    venueName: z.string(), courtName: z.string(), stageType: z.enum(['GROUP_STAGE', 'ELIMINATION']),
    roundNumber: count.nullish(), lastRound: count.nullish(), matchNumber: count,
  })).max(3),
})

export type DashboardDetails = z.infer<typeof dashboardSchema>
export type AgendaMatch = DashboardDetails['agenda'][number]
