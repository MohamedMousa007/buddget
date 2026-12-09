import type { PlannerAnswer } from '@/lib/store/types'
import type { Database, Json } from '@/lib/supabase/database.types'

type AnswerRow = Database['public']['Tables']['planner_answers']['Row']
type AnswerInsert = Database['public']['Tables']['planner_answers']['Insert']

export function plannerAnswerToRow(a: PlannerAnswer, userId: string): AnswerInsert {
  return {
    id: a.id, user_id: userId, q: a.q, body: a.body as NonNullable<Json>, answered_at: a.answeredAt, v: a.v,
    created_at: a.createdAt, edited_at: a.updatedAt,
  }
}

export function plannerAnswerFromRow(row: AnswerRow): PlannerAnswer {
  return {
    id: row.id, q: row.q, body: (row.body ?? {}) as Record<string, unknown>, answeredAt: row.answered_at, v: row.v,
    createdAt: row.created_at, updatedAt: row.edited_at,
  }
}
