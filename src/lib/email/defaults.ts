import { newBlock, type EmailBlock } from './blocks'
import type { EmailLocale } from './scenarios'

export interface TemplateContent {
  subject: string
  preheader: string
  blocks: EmailBlock[]
}

interface Copy {
  subject: string
  preheader: string
  eyebrow?: string
  title: string
  intro: string
  /** Label above the code box; omit for no code. */
  code?: string
  button?: string
  buttonUrl?: string
  /** A "what happens next" / fallback paragraph shown under the main action. */
  extra?: string
  noteTitle: string
  noteText: string
}

const CHROME: Record<EmailLocale, { expiry: string; footer: string }> = {
  en: { expiry: 'Expires in {{expires_in}}', footer: 'Sent by buddget\nThis is an automated message, please don’t reply.' },
  ar: { expiry: 'تنتهي الصلاحية خلال {{expires_in}}', footer: 'أُرسلت من بادجت\nهذه رسالة آلية، يُرجى عدم الرد عليها.' },
}

function build(locale: EmailLocale, c: Copy, withExpiry: boolean): TemplateContent {
  const blocks: EmailBlock[] = [
    newBlock('logo'),
    { ...(newBlock('heading') as Extract<EmailBlock, { type: 'heading' }>), eyebrow: c.eyebrow ?? '', text: c.title },
    { ...(newBlock('paragraph') as Extract<EmailBlock, { type: 'paragraph' }>), text: c.intro },
  ]
  if (c.button) blocks.push({ ...(newBlock('button') as Extract<EmailBlock, { type: 'button' }>), label: c.button, url: c.buttonUrl ?? '{{link}}' })
  if (c.code) blocks.push({ ...(newBlock('code') as Extract<EmailBlock, { type: 'code' }>), label: c.code })
  if (withExpiry) blocks.push({ ...(newBlock('paragraph') as Extract<EmailBlock, { type: 'paragraph' }>), text: CHROME[locale].expiry })
  if (c.extra) blocks.push({ ...(newBlock('paragraph') as Extract<EmailBlock, { type: 'paragraph' }>), text: c.extra })
  blocks.push(
    { ...(newBlock('note') as Extract<EmailBlock, { type: 'note' }>), title: c.noteTitle, text: c.noteText },
    newBlock('divider'),
    { ...(newBlock('footer') as Extract<EmailBlock, { type: 'footer' }>), text: CHROME[locale].footer },
  )
  return { subject: c.subject, preheader: c.preheader, blocks }
}

const COPY: Record<string, { en: Copy; ar: Copy; expiry: boolean }> = {
  confirm_signup: {
    expiry: true,
    en: { subject: 'Confirm your buddget account', preheader: 'Your buddget code is {{code}}. It expires in {{expires_in}}.', title: 'Confirm your email', intro: 'Enter this code in buddget to verify your email and finish setting up your account.', code: 'Verification code', noteTitle: 'Didn’t ask for this?', noteText: 'You can ignore this email. Someone may have typed your address by mistake, and nothing happens without the code.' },
    ar: { subject: 'أكّد حسابك في بادجت', preheader: 'رمزك في بادجت هو {{code}}. تنتهي صلاحيته خلال {{expires_in}}.', title: 'أكّد بريدك الإلكتروني', intro: 'أدخل هذا الرمز في بادجت للتحقق من بريدك الإلكتروني وإكمال إعداد حسابك.', code: 'رمز التحقق', noteTitle: 'لم تطلب هذا؟', noteText: 'يمكنك تجاهل هذه الرسالة. ربما كتب أحدهم عنوانك بالخطأ، ولن يحدث شيء بدون الرمز.' },
  },
  sign_in_code: {
    expiry: true,
    en: { subject: 'Your buddget sign-in code', preheader: 'Your buddget code is {{code}}. It expires in {{expires_in}}.', title: 'Sign in to buddget', intro: 'Enter this code to sign in, or tap the button.', button: 'Sign in', code: 'Sign-in code', noteTitle: 'Didn’t try to sign in?', noteText: 'You can ignore this email. Nobody can get in without the code or this link.' },
    ar: { subject: 'رمز تسجيل الدخول إلى بادجت', preheader: 'رمزك في بادجت هو {{code}}. تنتهي صلاحيته خلال {{expires_in}}.', title: 'سجّل الدخول إلى بادجت', intro: 'أدخل هذا الرمز لتسجيل الدخول، أو اضغط على الزر.', button: 'تسجيل الدخول', code: 'رمز الدخول', noteTitle: 'لم تحاول تسجيل الدخول؟', noteText: 'يمكنك تجاهل هذه الرسالة. لا يمكن لأحد الدخول بدون الرمز أو هذا الرابط.' },
  },
  password_reset: {
    expiry: true,
    en: { subject: 'Reset your buddget password', preheader: 'Choose a new password for your buddget account.', title: 'Reset your password', intro: 'Tap the button to choose a new password, or use the code below.', button: 'Reset password', code: 'Reset code', noteTitle: 'Didn’t ask for this?', noteText: 'Your password stays the same until you use this link. You can ignore this email.' },
    ar: { subject: 'إعادة تعيين كلمة مرور بادجت', preheader: 'اختر كلمة مرور جديدة لحسابك في بادجت.', title: 'أعد تعيين كلمة المرور', intro: 'اضغط على الزر لاختيار كلمة مرور جديدة، أو استخدم الرمز أدناه.', button: 'إعادة تعيين كلمة المرور', code: 'رمز إعادة التعيين', noteTitle: 'لم تطلب هذا؟', noteText: 'تبقى كلمة مرورك كما هي حتى تستخدم هذا الرابط. يمكنك تجاهل هذه الرسالة.' },
  },
  email_change: {
    expiry: true,
    en: { subject: 'Confirm your new buddget email', preheader: 'Confirm the new email address for your account.', title: 'Confirm your new email', intro: 'Someone asked to change the email address of your buddget account to {{new_email}}. Tap the button to confirm it, or use the code below.', button: 'Confirm email', code: 'Confirmation code', noteTitle: 'Didn’t ask for this?', noteText: 'Your email stays the same until you confirm. If this wasn’t you, change your password.' },
    ar: { subject: 'أكّد بريدك الجديد في بادجت', preheader: 'أكّد عنوان البريد الإلكتروني الجديد لحسابك.', title: 'أكّد بريدك الإلكتروني الجديد', intro: 'طُلب تغيير البريد الإلكتروني لحسابك في بادجت إلى {{new_email}}. اضغط على الزر للتأكيد، أو استخدم الرمز أدناه.', button: 'تأكيد البريد', code: 'رمز التأكيد', noteTitle: 'لم تطلب هذا؟', noteText: 'يبقى بريدك كما هو حتى تؤكد. إذا لم تكن أنت، غيّر كلمة المرور.' },
  },
  reauthentication: {
    expiry: true,
    en: { subject: 'Confirm it’s you', preheader: 'Your buddget code is {{code}}.', title: 'Confirm it’s you', intro: 'Enter this code to continue with the sensitive change you asked for.', code: 'Confirmation code', noteTitle: 'Didn’t ask for this?', noteText: 'Someone may be using your account. Change your password right away.' },
    ar: { subject: 'تأكيد هويتك', preheader: 'رمزك في بادجت هو {{code}}.', title: 'تأكد أنها أنت', intro: 'أدخل هذا الرمز لمتابعة التغيير الحساس الذي طلبته.', code: 'رمز التأكيد', noteTitle: 'لم تطلب هذا؟', noteText: 'ربما يستخدم أحدهم حسابك. غيّر كلمة المرور فورًا.' },
  },
  invite_admin: {
    expiry: false,
    en: { subject: 'You’re invited to the buddget admin portal', preheader: 'You’ve been invited to the buddget admin portal. Accept to set up your account.', eyebrow: 'Admin portal', title: 'You’re invited to the buddget admin portal', intro: 'You’ve been given staff access. Accept the invitation to sign in and finish setting up your admin account.', button: 'Accept invitation', extra: 'Button not working? Paste this link into your browser:\n{{link}}', noteTitle: 'Weren’t expecting this?', noteText: 'Ignore this email and no access is granted. This link is personal to you, so please don’t forward it.' },
    ar: { subject: 'دعوة للانضمام إلى لوحة إدارة بادجت', preheader: 'تمت دعوتك إلى لوحة إدارة بادجت. اقبل الدعوة لإعداد حسابك.', eyebrow: 'لوحة الإدارة', title: 'دعوة للانضمام إلى لوحة إدارة بادجت', intro: 'مُنحت صلاحية الفريق. اقبل الدعوة لتسجيل الدخول وإكمال إعداد حساب الإدارة.', button: 'قبول الدعوة', extra: 'الزر لا يعمل؟ الصق هذا الرابط في المتصفح:\n{{link}}', noteTitle: 'لم تكن تتوقع هذا؟', noteText: 'تجاهل هذه الرسالة ولن يُمنح أي وصول. هذا الرابط شخصي لك، لذا يُرجى عدم تمريره.' },
  },
  admin_unlock_code: {
    expiry: true,
    en: { subject: 'Your buddget admin portal code', preheader: 'Your admin portal code is {{code}}.', eyebrow: 'Admin portal', title: 'Your admin code', intro: 'Enter this code to continue in the admin portal.', code: 'Admin code', noteTitle: 'Didn’t ask for this?', noteText: 'Someone may know your password. Change it and tell the team.' },
    ar: { subject: 'رمز لوحة إدارة بادجت', preheader: 'رمز لوحة الإدارة هو {{code}}.', eyebrow: 'لوحة الإدارة', title: 'رمز الإدارة', intro: 'أدخل هذا الرمز للمتابعة في لوحة الإدارة.', code: 'رمز الإدارة', noteTitle: 'لم تطلب هذا؟', noteText: 'ربما يعرف أحدهم كلمة مرورك. غيّرها وأبلغ الفريق.' },
  },
  invite_user: {
    expiry: false,
    en: { subject: 'You’re invited to buddget', preheader: 'Accept your invitation and set up your account.', title: 'You’re invited to buddget', intro: 'You’ve been invited to join buddget, the app that makes managing your money simple. Accept the invitation to create your account.', button: 'Accept invitation', extra: 'Button not working? Paste this link into your browser:\n{{link}}', noteTitle: 'Weren’t expecting this?', noteText: 'Ignore this email and no account is created.' },
    ar: { subject: 'دعوة للانضمام إلى بادجت', preheader: 'اقبل الدعوة وأنشئ حسابك.', title: 'تمت دعوتك إلى بادجت', intro: 'تمت دعوتك للانضمام إلى بادجت، التطبيق الذي يجعل إدارة أموالك أسهل. اقبل الدعوة لإنشاء حسابك.', button: 'قبول الدعوة', extra: 'الزر لا يعمل؟ الصق هذا الرابط في المتصفح:\n{{link}}', noteTitle: 'لم تكن تتوقع هذا؟', noteText: 'تجاهل هذه الرسالة ولن يتم إنشاء أي حساب.' },
  },
  password_changed: {
    expiry: false,
    en: { subject: 'Your buddget password was changed', preheader: 'Your password was just changed.', title: 'Your password was changed', intro: 'The password for your buddget account was just changed.', noteTitle: 'Wasn’t you?', noteText: 'Reset your password right away and contact {{support_email}}.' },
    ar: { subject: 'تم تغيير كلمة مرور بادجت', preheader: 'تم تغيير كلمة مرورك للتو.', title: 'تم تغيير كلمة المرور', intro: 'تم تغيير كلمة مرور حسابك في بادجت للتو.', noteTitle: 'لم تكن أنت؟', noteText: 'أعد تعيين كلمة المرور فورًا وتواصل معنا على {{support_email}}.' },
  },
  email_changed: {
    expiry: false,
    en: { subject: 'Your buddget email was changed', preheader: 'The email address on your account changed.', title: 'Your email was changed', intro: 'The email address for your buddget account changed from {{old_email}} to {{new_email}}.', noteTitle: 'Wasn’t you?', noteText: 'Contact {{support_email}} right away.' },
    ar: { subject: 'تم تغيير بريدك في بادجت', preheader: 'تغيّر البريد الإلكتروني لحسابك.', title: 'تم تغيير بريدك الإلكتروني', intro: 'تغيّر البريد الإلكتروني لحسابك في بادجت من {{old_email}} إلى {{new_email}}.', noteTitle: 'لم تكن أنت؟', noteText: 'تواصل معنا فورًا على {{support_email}}.' },
  },
  admin_alert: {
    expiry: false,
    en: { subject: '{{alert_title}}', preheader: '{{alert_severity}} · {{alert_due}}', eyebrow: 'Admin alert', title: '{{alert_title}}', intro: '{{alert_severity}} · {{alert_due}}. Open the admin Inbox for the details.', button: 'Open the Inbox', noteTitle: 'Why you got this', noteText: 'You are on the buddget admin team. Only the owner can turn these emails off.' },
    ar: { subject: '{{alert_title}}', preheader: '{{alert_severity}} · {{alert_due}}', eyebrow: 'تنبيه الإدارة', title: '{{alert_title}}', intro: '{{alert_severity}} · {{alert_due}}. افتح صندوق الإدارة لعرض التفاصيل.', button: 'افتح الصندوق', noteTitle: 'لماذا وصلتك هذه الرسالة', noteText: 'أنت عضو في فريق إدارة بادجت. المالك وحده يمكنه إيقاف هذه الرسائل.' },
  },
  welcome: {
    expiry: false,
    en: { subject: 'Welcome to buddget, {{first_name}}', preheader: 'We’re so glad you’re here. Here’s how to get started.', eyebrow: 'Welcome', title: 'Welcome to buddget, {{first_name}}', intro: 'We’re so glad you’re here. buddget helps you see where your money goes, plan your month and reach the goals that matter to you, without the spreadsheets.', button: 'Open buddget', buttonUrl: 'https://buddget.app', extra: 'A good first step: add your first expense, or let buddget read your bank SMS, and your month starts to take shape.', noteTitle: 'We’re here to help.', noteText: 'Questions or ideas? Write to {{support_email}}. A real person reads every message.' },
    ar: { subject: 'أهلًا بك في بادجت يا {{first_name}}', preheader: 'سعداء بانضمامك. إليك كيف تبدأ.', eyebrow: 'أهلًا بك', title: 'أهلًا بك في بادجت يا {{first_name}}', intro: 'سعداء جدًا بانضمامك. يساعدك بادجت على معرفة أين تذهب أموالك، والتخطيط لشهرك، وتحقيق أهدافك المهمة، بدون جداول معقدة.', button: 'افتح بادجت', buttonUrl: 'https://buddget.app', extra: 'خطوة أولى مناسبة: أضف أول مصروف لك، أو دع بادجت يقرأ رسائل البنك، وسيبدأ شهرك بالاتضاح.', noteTitle: 'نحن هنا لمساعدتك.', noteText: 'لديك سؤال أو فكرة؟ راسلنا على {{support_email}}. شخص حقيقي يقرأ كل رسالة.' },
  },
}

/** The templates compiled into the app. Used to seed the database and whenever a stored template is missing or fails to render. */
export function builtinTemplate(key: string, locale: EmailLocale): TemplateContent | null {
  const c = COPY[key]
  return c ? build(locale, c[locale], c.expiry) : null
}

/** A starting point for a new custom scenario. */
export function blankTemplate(locale: EmailLocale): TemplateContent {
  return build(locale, { subject: locale === 'ar' ? 'رسالة من بادجت' : 'A message from buddget', preheader: '', title: locale === 'ar' ? 'عنوان' : 'Heading', intro: locale === 'ar' ? 'اكتب رسالتك هنا.' : 'Write your message here.', noteTitle: '', noteText: '' }, false)
}
