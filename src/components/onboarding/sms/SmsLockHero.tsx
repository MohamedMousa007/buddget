'use client'

import { MessageCircle } from 'lucide-react'
import { useLocale, useT } from '@/lib/i18n'
import { formatLocalized } from '@/lib/i18n/dateFormat'
import type { LockStory } from '@/lib/i18n/tourCopy'
import { cn } from '@/lib/utils'
import s from './smsSetup.module.css'

/**
 * The branded lock-screen story (approved mockup sms-intro-b, B1): a bank SMS arrives, is read, and buddget's "Logged"
 * notification lands on top. Loops every 8 s; Reduce Motion shows the final frame. Android gets a punch-hole camera.
 * `story` swaps in another text (the tour's persona); without it the setup screens' coffee story shows.
 */
export function SmsLockHero({ platform = 'ios', story }: { platform?: 'ios' | 'android'; story?: LockStory }) {
  const c = useT().smsSetup
  const { locale } = useLocale()
  const s0: LockStory = story ?? {
    bank: c.heroBank, smsPre: c.heroSmsPre, smsAmount: 'EGP 45.00', smsMid: c.heroSmsMid, merchant: 'STARBUCKS', smsPost: c.heroSmsPost,
    loggedAmount: 'EGP 45', loggedPost: c.heroLoggedPost, detail: c.heroLoggedDetail,
  }
  return (
    <div className={cn(s.illo, s.heroStage, 'relative flex min-h-0 flex-1 justify-center overflow-hidden pt-3')} aria-hidden>
      <div className={s.device}>
        <div className={s.wall}>
          <div className={cn(s.island, platform === 'android' && s.punchHole)} />
          <div className={s.battery} />
          <div className={s.lock}>
            <div className={s.date}>{formatLocalized(new Date(), 'EEEE d MMMM', locale)}</div>
            <div className={s.time}>9:41</div>
          </div>
          <div className={s.list} dir={locale === 'ar' ? 'rtl' : 'ltr'}>
            <div className={cn(s.note, s.sms)}>
              <span className={cn(s.noteIcon, s.msgIcon)}><MessageCircle className="size-[17px]" fill="currentColor" strokeWidth={0} /></span>
              <div className={s.noteBody}>
                <div className={s.noteHead}>{s0.bank}<span>{c.heroNow}</span></div>
                <p className={s.noteText}>
                  {s0.smsPre}<span dir="ltr" className={s.u}>{s0.smsAmount}</span>{s0.smsMid}<span dir="ltr" className={s.u}>{s0.merchant}</span>{s0.smsPost}
                </p>
              </div>
              <span className={s.scan} />
              <span className={s.ding} />
            </div>
            <div className={cn(s.note, s.bud)}>
              {/* eslint-disable-next-line @next/next/no-img-element -- a bundled app asset in a static export (images are unoptimized), sized by CSS */}
              <img className={s.noteIcon} src="/icons/icon-192.png" alt="" />
              <div className={s.noteBody}>
                <div className={s.noteHead}>buddget<span>{c.heroNow}</span></div>
                <p className={cn(s.noteText, s.budText)}>
                  <b className={s.logged}>{c.heroLogged}</b> <span dir="ltr" className={s.amount}>{s0.loggedAmount}</span>{s0.loggedPost}
                </p>
                <div className={s.detail}>{s0.detail}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
