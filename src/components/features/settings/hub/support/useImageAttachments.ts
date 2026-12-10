'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { beginNativeFlow, endNativeFlow } from '@/lib/native/appLockPolicy'
import { attachmentProblem, isVideo, MAX_ATTACHMENTS, type Attachment } from '@/lib/support/attachments'
import { planIntake } from '@/lib/support/attachmentIntake'
import { uploadSupportAttachment, videoDurationMs, type UploadProblem } from '@/lib/support/uploadAttachment'
import { useSupportCopy } from '@/lib/support/supportCopy'
import type { CarriedDraft } from './types'

export interface PickedImage {
  id: string
  preview: string
  video: boolean
  uploaded: Attachment | null
  state: 'uploading' | 'ready' | 'failed'
  /** Upload progress, 0 to 1, while uploading. */
  progress: number
  /** Kept for a retry; a carried draft's already-uploaded items have none. */
  file?: File
  durationMs?: number
}

/**
 * Photos and a short video picked for one message: checked, uploaded straight away with progress, previewed, removable,
 * and retried by a tap when an upload fails. A carried draft starts it with its already-uploaded items.
 */
export function useImageAttachments(seed?: Pick<CarriedDraft, 'attachments' | 'previews'>) {
  const copy = useSupportCopy()
  const [items, setItems] = useState<PickedImage[]>(() =>
    (seed?.attachments ?? []).map((a, i) => ({ id: crypto.randomUUID(), preview: seed?.previews[i] ?? '', video: isVideo(a.mime), uploaded: a, state: 'ready' as const, progress: 1 })),
  )
  const [error, setError] = useState<string | null>(null)
  const [input, setInput] = useState<HTMLInputElement | null>(null)
  const itemsRef = useRef(items)
  useEffect(() => {
    itemsRef.current = items
  })
  useEffect(() => () => itemsRef.current.forEach((i) => URL.revokeObjectURL(i.preview)), [])

  const patch = useCallback((id: string, next: Partial<PickedImage>) => setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...next } : i))), [])

  const remove = useCallback((id: string) => {
    setItems((prev) => {
      const gone = prev.find((i) => i.id === id)
      if (gone) URL.revokeObjectURL(gone.preview)
      return prev.filter((i) => i.id !== id)
    })
  }, [])

  const problemText = useCallback(
    (p: UploadProblem, video: boolean) =>
      p === 'quota' ? copy.attachQuota : p === 'rate' ? copy.attachRate : p === 'type' ? copy.attachType : p === 'duration' ? copy.attachDuration : p === 'size' ? (video ? copy.attachVideoSize : copy.attachSize) : copy.attachFailed,
    [copy],
  )

  const upload = useCallback(
    (id: string, file: File, video: boolean, durationMs?: number) => {
      patch(id, { state: 'uploading', progress: 0 })
      void uploadSupportAttachment(file, durationMs, (progress) => patch(id, { progress })).then((r) => {
        if (r.ok) {
          patch(id, { uploaded: r.attachment, state: 'ready', progress: 1 })
          return
        }
        setError(problemText(r.problem, video))
        // A file the server will never take is removed; a dropped connection stays for a retry.
        if (r.problem === 'network') patch(id, { state: 'failed' })
        else remove(id)
      })
    },
    [patch, problemText, remove],
  )

  const add = useCallback(
    async (files: FileList | null) => {
      setError(null)
      const list = Array.from(files ?? [])
      const plan = planIntake(itemsRef.current, list)
      if (plan.refused) setError(plan.refused === 'count' ? copy.attachCount(MAX_ATTACHMENTS) : copy.attachOneVideo)
      for (const i of plan.accept) {
        const file = list[i]!
        const video = isVideo(file.type)
        const durationMs = video ? ((await videoDurationMs(file)) ?? undefined) : undefined
        const problem = attachmentProblem({ type: file.type, size: file.size, durationMs })
        if (problem) {
          setError(problemText(problem === 'count' ? 'network' : problem, video))
          continue
        }
        const id = crypto.randomUUID()
        setItems((prev) => [...prev, { id, preview: URL.createObjectURL(file), video, uploaded: null, state: 'uploading', progress: 0, file, durationMs }])
        upload(id, file, video, durationMs)
      }
    },
    [copy, problemText, upload],
  )

  const retry = useCallback(
    (id: string) => {
      const item = itemsRef.current.find((i) => i.id === id)
      if (!item?.file || item.state !== 'failed') return
      setError(null)
      upload(id, item.file, item.video, item.durationMs)
    },
    [upload],
  )

  /** Clears the strip after a send. The previews stay alive for the optimistic bubble, so they are not revoked here. */
  const reset = useCallback(() => {
    setItems([])
    setError(null)
  }, [])

  // The system photo picker hides the WebView without the person leaving the app: the app lock must not ask again.
  const pick = useCallback(() => {
    if (!input) return
    beginNativeFlow()
    let ended = false
    const end = () => {
      if (!ended) endNativeFlow()
      ended = true
    }
    input.addEventListener('change', end, { once: true })
    input.addEventListener('cancel', end, { once: true })
    window.addEventListener('focus', () => window.setTimeout(end, 1000), { once: true })
    input.click()
  }, [input])

  return {
    items,
    error,
    pick,
    add,
    retry,
    remove,
    reset,
    /** Callback ref for the hidden file input. */
    bindInput: setInput,
    busy: items.some((i) => i.state === 'uploading'),
    ready: items.flatMap((i) => (i.uploaded ? [i.uploaded] : [])),
    full: items.length >= MAX_ATTACHMENTS,
  }
}

export type ImageAttachments = ReturnType<typeof useImageAttachments>
