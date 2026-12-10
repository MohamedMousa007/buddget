import { isVideo, MAX_ATTACHMENTS, MAX_VIDEOS } from './attachments'

/**
 * Which newly picked files fit the message before any of them is read: at most MAX_ATTACHMENTS in all and MAX_VIDEOS
 * videos. Files that do not fit are dropped in pick order, and the first reason is reported once.
 */
export function planIntake(existing: ReadonlyArray<{ video: boolean }>, picked: ReadonlyArray<{ type: string }>): { accept: number[]; refused: 'count' | 'one_video' | null } {
  let room = MAX_ATTACHMENTS - existing.length
  let videos = existing.filter((e) => e.video).length
  const accept: number[] = []
  let refused: 'count' | 'one_video' | null = null
  picked.forEach((f, i) => {
    const video = isVideo(f.type)
    if (room <= 0) {
      refused ??= 'count'
      return
    }
    if (video && videos >= MAX_VIDEOS) {
      refused ??= 'one_video'
      return
    }
    accept.push(i)
    room--
    if (video) videos++
  })
  return { accept, refused }
}
