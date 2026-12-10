import { useLocale } from '@/lib/i18n'

export interface AdminTrustedDeviceCopy {
  rememberLabel: string
  rememberHint: string
  panelTitle: string
  panelDescription: string
  empty: string
  thisDevice: string
  added: string
  used: string
  expires: string
  forget: string
  forgotten: string
  signOutOthersBody: string
}

const en: AdminTrustedDeviceCopy = {
  rememberLabel: 'Remember this device for 30 days',
  rememberHint: 'You will still need your password. Leave this off on a shared computer.',
  panelTitle: 'Remembered devices',
  panelDescription: 'These browsers skip the emailed code for 30 days. Your password is always required.',
  empty: 'No remembered devices.',
  thisDevice: 'This device',
  added: 'Added',
  used: 'used',
  expires: 'expires',
  forget: 'Forget',
  forgotten: 'Device forgotten',
  signOutOthersBody: 'Every other session is locked immediately, and every remembered device will need the emailed code again.',
}

const ar: AdminTrustedDeviceCopy = {
  rememberLabel: 'تذكّر هذا الجهاز لمدة 30 يومًا',
  rememberHint: 'ستظل كلمة المرور مطلوبة. لا تفعّل هذا الخيار على جهاز مشترك.',
  panelTitle: 'الأجهزة المحفوظة',
  panelDescription: 'لا تطلب هذه المتصفحات الرمز المرسل بالبريد لمدة 30 يومًا. كلمة المرور مطلوبة دائمًا.',
  empty: 'لا توجد أجهزة محفوظة.',
  thisDevice: 'هذا الجهاز',
  added: 'أُضيف',
  used: 'آخر استخدام',
  expires: 'ينتهي',
  forget: 'إزالة',
  forgotten: 'تمت إزالة الجهاز',
  signOutOthersBody: 'تُقفل كل الجلسات الأخرى فورًا، وستحتاج كل الأجهزة المحفوظة إلى الرمز المرسل بالبريد من جديد.',
}

export function useAdminTrustedDeviceCopy(): AdminTrustedDeviceCopy {
  return useLocale().locale === 'ar' ? ar : en
}
