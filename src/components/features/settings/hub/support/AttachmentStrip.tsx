'use client'

import { ImagePlus, Play, RotateCw, X } from 'lucide-react'
import { IconButton } from '@/components/ui/IconButton'
import { ProgressRing } from '@/components/ui/ProgressRing'
import { SelectableCard } from '@/components/ui/SelectableCard'
import { ATTACHMENT_TYPES } from '@/lib/support/attachments'
import { useSupportCopy } from '@/lib/support/supportCopy'
import { cn } from '@/lib/utils'
import type { ImageAttachments, PickedImage } from './useImageAttachments'

const ACCEPT = Object.keys(ATTACHMENT_TYPES).join(',')

/**
 * The hidden picker plus a row of picked photos and videos: each tile shows its upload progress as a ring, a failed one
 * retries on tap, and every one has a remove button. `addTile` ends the row with a dashed add tile (the new-message form);
 * the reply bar has its own add button instead.
 */
export function AttachmentStrip({ att, addTile = false, size = 'md' }: { att: ImageAttachments; addTile?: boolean; size?: 'sm' | 'md' }) {
  const copy = useSupportCopy()
  const { bindInput, items, error, add, remove, retry, pick, full } = att
  const tile = size === 'md' ? 'size-[4.5rem]' : 'size-14'
  return (
    <>
      <input ref={bindInput} type="file" accept={ACCEPT} multiple className="hidden" tabIndex={-1} aria-hidden onChange={(e) => { void add(e.target.files); e.target.value = '' }} />
      {items.length || addTile ? (
        <ul className="-mx-2 flex gap-4 overflow-x-auto px-2 pt-2 pb-1 hide-scrollbar">
          {items.map((item, i) => (
            <li key={item.id} className={cn('relative shrink-0', tile)}>
              <Thumb item={item} n={i + 1} onRetry={() => retry(item.id)} />
              <IconButton variant="overlay" size="sm" shape="round" className="absolute -end-1.5 -top-1.5 size-6" aria-label={copy.removeAttachment(i + 1)} onClick={() => remove(item.id)}>
                <X className="size-3.5" aria-hidden />
              </IconButton>
            </li>
          ))}
          {addTile && !full ? (
            <li className={cn('shrink-0', tile)}>
              <SelectableCard
                as="action"
                layout="tile"
                onClick={pick}
                aria-label={copy.attach}
                className="size-full justify-center border-dashed px-0 py-0 text-[var(--color-brand-text-secondary)] [&_svg]:size-5"
              >
                <ImagePlus aria-hidden />
              </SelectableCard>
            </li>
          ) : null}
        </ul>
      ) : null}
      {error ? <p role="alert" dir="auto" className="text-left text-xs leading-snug text-[var(--color-brand-red)] [text-wrap:pretty]">{error}</p> : null}
    </>
  )
}

function Thumb({ item, n, onRetry }: { item: PickedImage; n: number; onRetry: () => void }) {
  const copy = useSupportCopy()
  const media = item.video ? (
    <video src={item.preview} muted playsInline preload="metadata" className="size-full object-cover" />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element -- a local object URL, not an optimisable asset
    <img src={item.preview} alt="" className="size-full object-cover" />
  )
  const frame = 'relative size-full overflow-hidden rounded-xl bg-[var(--color-brand-sunken)] outline outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10'

  if (item.state === 'failed') {
    return (
      <SelectableCard as="action" layout="tile" onClick={onRetry} aria-label={copy.retryAttachment(n)} className={cn(frame, 'border-[var(--color-brand-red)] p-0')}>
        {media}
        <span className="absolute inset-0 grid place-items-center bg-black/45 text-white" aria-hidden>
          <RotateCw className="size-5" />
        </span>
      </SelectableCard>
    )
  }

  const pct = Math.round(item.progress * 100)
  return (
    <div className={frame} role={item.state === 'uploading' ? 'progressbar' : 'img'} aria-label={item.state === 'uploading' ? copy.uploading(n, pct) : `${item.video ? copy.video : copy.photo} ${n}`} aria-valuenow={item.state === 'uploading' ? pct : undefined} aria-valuemin={item.state === 'uploading' ? 0 : undefined} aria-valuemax={item.state === 'uploading' ? 100 : undefined}>
      {media}
      {item.state === 'uploading' ? (
        <span className="absolute inset-0 grid place-items-center bg-black/35" aria-hidden>
          <ProgressRing pct={Math.max(4, pct)} size={30} stroke={3} track="rgb(255 255 255 / 0.35)" arc="white" />
        </span>
      ) : item.video ? (
        <span className="absolute bottom-1 start-1 grid size-5 place-items-center rounded-full bg-black/55 text-white" aria-hidden>
          <Play className="size-3" />
        </span>
      ) : null}
    </div>
  )
}
