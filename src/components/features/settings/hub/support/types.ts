import type { UserFacingStatus } from '@/lib/support/conversation'

export interface ConversationRow {
  number: number
  subject: string
  display_status: UserFacingStatus
  /** The stored v1 status (with in_progress); absent on servers that predate it. */
  stage?: string
  unread: boolean
  last_message_at: string | null
  last_message_from: string | null
  last_message_preview: string | null
  created_at: string
}

export interface ThreadMessage {
  id: string
  author_type: string
  author_name: string | null
  body: string
  created_at: string
  attachments: Array<{ url: string; mime: string }>
}

export interface ThreadTicket {
  number: number
  subject: string
  display_status: UserFacingStatus
  stage?: string
  updated_at?: string
  can_reply: boolean
  can_rate: boolean
  can_close?: boolean
  can_reopen?: boolean
  csat_rating: number | null
  /** Public status history, oldest first. */
  events?: Array<{ kind: string; to: string | null; at: string }>
}

/** A message that has left the composer but is not in the thread yet. */
export interface PendingMessage {
  localId: string
  body: string
  attachments: Array<{ path: string; mime: string; size: number }>
  previews: string[]
  /** closed: the conversation was closed before it landed; it can only move to a new conversation. */
  state: 'sending' | 'failed' | 'closed'
  created_at: string
}

/** What a message that could not land carries into a new conversation. */
export interface CarriedDraft {
  body: string
  attachments: PendingMessage['attachments']
  previews: string[]
}

/** Body text for a message that was only a photo or video. */
export const PHOTO_ONLY_BODY = '📷'
