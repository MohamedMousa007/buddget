'use client'

import { useEffect, useRef } from 'react'
import { useAuth } from '@/components/auth/auth-context'
import { takePasswordUpdatedHint } from '@/components/auth/passwordUpdatedHint'
import { useActionToast } from '@/components/ui/ActionToast'
import { useT } from '@/lib/i18n'
import { createClient } from '@/lib/supabase/client'

/**
 * After a password reset `/reset-password/confirm` signs this device back in and hard-loads `/`. Say it worked; if the
 * sign-in did not stick, open the sign-in modal with the "sign in with your new password" prompt instead.
 */
export function PasswordUpdatedNotice() {
  const { openAuthModal } = useAuth()
  const showToast = useActionToast()
  const t = useT()
  const handled = useRef(false)

  useEffect(() => {
    if (handled.current) return
    handled.current = true
    if (!takePasswordUpdatedHint()) return
    void (async () => {
      const { data } = await createClient().auth.getSession()
      if (data.session) showToast(t.resetPassword.successSignedIn)
      else openAuthModal('/', t.resetPassword.successSignInPrompt, 'signin')
    })()
  }, [openAuthModal, showToast, t.resetPassword.successSignedIn, t.resetPassword.successSignInPrompt])

  return null
}
