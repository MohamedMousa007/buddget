'use client'

import { useEffect, useState } from 'react'
import { Moon, Plus, Sun, X } from 'lucide-react'
import { BuddgyIcon } from '@/components/ai/BuddgyIcon'
import { Button } from '@/components/ui/button'
import { CountrySelect } from '@/components/ui/CountrySelect'
import { CurrencyField } from '@/components/ui/CurrencyField'
import { CurrencySheet } from '@/components/ui/CurrencySheet'
import { Input } from '@/components/ui/input'
import { OptionChip } from '@/components/ui/OptionChip'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { defaultSecondCurrency } from '@/hooks/useSettingToggle'
import { useLocale } from '@/lib/i18n'
import { useTourStartCopy } from '@/lib/i18n/tourStartCopy'
import { countryForCurrency, currencyForCountry } from '@/lib/onboarding/countryCurrency'
import { countryNameEnFromCode, resolveProfileCountryToCode } from '@/lib/profile/countryOptions'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import type { Currency } from '@/lib/store/types'
import { applyTheme, initialLook, resolveEffective } from '@/lib/theme/applyTheme'
import { StartPage } from './StartPage'
import { signInName } from './WelcomeScreen'

const label = 'mb-2 block text-xs font-semibold text-[var(--color-brand-text-secondary)]'

/** Name, where you live (the main currency follows), an optional second currency and Light or Dark (previewed at once). Saved only on Continue. */
export function PrefsScreen({ onBack, onNext }: { onBack: () => void; onNext: () => void }) {
  const c = useTourStartCopy().prefs
  const { locale } = useLocale()
  const profile = useFinanceStore((s) => s.profile)
  const settings = useFinanceStore((s) => s.settings)
  const [name, setName] = useState(() => signInName(profile.name))
  const [country, setCountry] = useState(() => profile.country ?? countryNameEnFromCode(countryForCurrency(settings.baseCurrency) ?? '') ?? '')
  const [currency, setCurrency] = useState<Currency>(settings.baseCurrency)
  const [unsupported, setUnsupported] = useState(false)
  const [second, setSecond] = useState<Currency | null>(() => (settings.showSecondaryCurrency ? settings.secondaryCurrency : defaultSecondCurrency(settings.baseCurrency)))
  const [secondTouched, setSecondTouched] = useState(false)
  const [picking, setPicking] = useState(false)
  // The phone's own mode until this screen was saved once (a saved country marks that); then the saved choice.
  const [theme, setTheme] = useState<'dark' | 'light'>(() => initialLook(settings.theme, !!profile.country, resolveEffective('system')))
  // Look previews at once; leaving without Continue (Back, hardware back) puts the saved theme back.
  useEffect(() => {
    applyTheme(theme)
    return () => applyTheme(useFinanceStore.getState().settings.theme)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps -- once, on arrival
  const pickTheme = (next: typeof theme) => {
    setTheme(next)
    applyTheme(next)
  }

  const pickCountry = (nameEn: string) => {
    setCountry(nameEn)
    const own = currencyForCountry(resolveProfileCountryToCode(nameEn))
    const main = own ?? 'USD'
    setUnsupported(!own)
    setCurrency(main)
    if (!secondTouched) setSecond(defaultSecondCurrency(main))
  }

  const save = () => {
    const { updateProfile, updateSettings } = useFinanceStore.getState()
    const secondary = second && second !== currency ? second : null
    updateProfile({ name: name.trim(), ...(country ? { country } : {}) })
    updateSettings({ baseCurrency: currency, theme, ...(secondary ? { secondaryCurrency: secondary, showSecondaryCurrency: true } : { showSecondaryCurrency: false }) })
    applyTheme(theme)
    onNext()
  }

  return (
    <StartPage
      onBack={onBack}
      stickyFooter
      footer={<Button size="cta-block" className="rounded-full" disabled={!name.trim()} onClick={save}>{c.cont}</Button>}
    >
      <div className="flex items-start gap-3 pt-2">
        <BuddgyIcon mood="talking" size={32} className="-mt-1 shrink-0 text-[var(--color-brand-text-primary)]" />
        <p className="text-[0.9375rem] font-semibold leading-snug text-balance text-[var(--color-brand-text-primary)]">{c.lead}</p>
      </div>

      <div className="mt-6 flex flex-col gap-6">
        <label className="block">
          <span className={label}>{c.name}</span>
          <Input size="brand" value={name} onChange={(e) => setName(e.target.value)} placeholder={c.namePlaceholder} autoComplete="given-name" maxLength={40} />
        </label>

        <div>
          <span className={label}>{c.where}</span>
          <div className="flex flex-col gap-2">
            <CountrySelect value={country} onChange={pickCountry} locale={locale} placeholder={c.countryPlaceholder} />
            <CurrencyField
              value={currency}
              onChange={(code: Currency) => {
                setCurrency(code)
                setUnsupported(false)
              }}
              className="h-12 w-full rounded-xl border border-[var(--color-brand-border)] bg-[var(--color-brand-card)] px-4"
            />
            <p className="px-1 text-xs leading-snug text-[var(--color-brand-text-secondary)]">{unsupported ? c.unsupported : c.fromCountry}</p>
          </div>
        </div>

        <div>
          <span className={label}>{c.second}</span>
          <div className="flex flex-wrap gap-2">
            {second && second !== currency ? (
              <OptionChip
                selected
                surface="card"
                aria-label={c.remove(second)}
                onClick={() => {
                  setSecond(null)
                  setSecondTouched(true)
                }}
              >
                <span className="font-mono-numbers">{second}</span>
                <X className="size-[15px]" aria-hidden />
              </OptionChip>
            ) : (
              <OptionChip as="trigger" surface="card" className="border-dashed" onClick={() => setPicking(true)}>
                <Plus className="size-[15px]" aria-hidden />
                {c.add}
              </OptionChip>
            )}
          </div>
        </div>

        <div>
          <span className={label}>{c.look}</span>
          <SegmentedControl
            ariaLabel={c.look}
            value={theme}
            onChange={pickTheme}
            options={[
              { value: 'light', label: c.light, icon: <Sun className="size-4" /> },
              { value: 'dark', label: c.dark, icon: <Moon className="size-4" /> },
            ]}
          />
        </div>
      </div>

      <CurrencySheet
        open={picking}
        value={second ?? ''}
        base={currency}
        onSelect={(code) => {
          setSecond(code as Currency)
          setSecondTouched(true)
          setPicking(false)
        }}
        onClose={() => setPicking(false)}
      />
    </StartPage>
  )
}
