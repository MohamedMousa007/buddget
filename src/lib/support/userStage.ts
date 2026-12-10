import type { UserFacingStatus } from './conversation'
import { MESSAGE_MIN, type Topic } from './topics'

/**
 * What a conversation's status means to the person who wrote in. `stage` (the stored v1 status) wins; `display_status`
 * is the fallback for a server that predates it, and it alone cannot tell "we're on it" from "waiting for you".
 */
export type UserStage = 'received' | 'in_progress' | 'needs_reply' | 'resolved' | 'closed'

export function userStage(t: { stage?: string | null; display_status: UserFacingStatus }): UserStage {
  switch (t.stage) {
    case 'closed':
      return 'closed'
    case 'resolved':
      return 'resolved'
    case 'pending':
      return 'needs_reply'
    case 'in_progress':
      return 'in_progress'
    case 'open':
      return t.display_status === 'waiting' ? 'needs_reply' : 'received'
  }
  if (t.display_status === 'waiting') return 'needs_reply'
  if (t.display_status === 'open') return 'received'
  return t.display_status
}

export type ConversationGroup = 'reply' | 'open' | 'done'
const GROUP_OF: Record<UserStage, ConversationGroup> = { needs_reply: 'reply', received: 'open', in_progress: 'open', resolved: 'done', closed: 'done' }
const GROUP_ORDER: readonly ConversationGroup[] = ['reply', 'open', 'done']

/** The list in three groups (Needs your reply, Open, Resolved and closed), each keeping the server's newest-first order. Empty groups are left out. */
export function groupConversations<T extends { stage?: string | null; display_status: UserFacingStatus }>(rows: readonly T[]): Array<{ group: ConversationGroup; rows: T[] }> {
  const by = new Map<ConversationGroup, T[]>()
  for (const r of rows) {
    const g = GROUP_OF[userStage(r)]
    by.set(g, [...(by.get(g) ?? []), r])
  }
  return GROUP_ORDER.flatMap((group) => (by.get(group)?.length ? [{ group, rows: by.get(group)! }] : []))
}

/** Why a new message cannot be sent yet, in the order the person would fix it. Null when it can. */
export function submitBlocker(s: { topic: Topic | null; message: string; uploading: boolean; online: boolean }): 'topic' | 'length' | 'uploading' | 'offline' | null {
  if (!s.topic) return 'topic'
  if (s.message.trim().length < MESSAGE_MIN) return 'length'
  if (s.uploading) return 'uploading'
  if (!s.online) return 'offline'
  return null
}

/** What a refused reply means: the conversation closed meanwhile, it was reopened too often, or it simply did not send. */
export function replyFailure(status: number, body: unknown): 'closed' | 'reopen_limit' | 'failed' {
  if (status !== 409) return 'failed'
  return (body as { error?: unknown } | null)?.error === 'reopen_limit' ? 'reopen_limit' : 'closed'
}
