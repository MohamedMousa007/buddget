import { useLocale } from '@/lib/i18n'
import type { UserFacingStatus } from './conversation'

export interface SupportCopy {
  entry: string
  entryHint: string
  unreadHint: (n: number) => string
  conversations: string
  newMessage: string
  empty: string
  emptyHint: string
  status: Record<UserFacingStatus, string>
  team: string
  you: string
  unread: string
  composer: string
  send: string
  attach: string
  removeAttachment: (n: number) => string
  sending: string
  failed: string
  retry: string
  closedNote: string
  closedNotSent: string
  startNew: string
  kindLabel: string
  start: string
  startFailed: string
  attachNotSaved: string
  contextNote: string
  attachType: string
  attachSize: string
  attachCount: (max: number) => string
  attachFailed: string
  attachDuration: string
  attachVideoSize: string
  attachOneVideo: string
  video: string
  topics: Record<'problem' | 'question' | 'idea' | 'billing', string>
  messageHint: string
  csatAsk: string
  csatUp: string
  csatDown: string
  csatComment: string
  csatSend: string
  csatThanks: string
  photo: string
  loadFailed: string
  back: string
  resolvedNote: string
  openThread: string
}

const en: SupportCopy = {
  entry: 'Messages',
  entryHint: 'Chat with the buddget team: bugs, ideas, questions',
  unreadHint: (n) => (n === 1 ? '1 new reply' : `${n} new replies`),
  conversations: 'Messages',
  newMessage: 'New message',
  empty: 'No conversations yet',
  emptyHint: 'Tell us about a bug, an idea or a question. A real person on the team replies here.',
  status: { open: 'Open', waiting: 'Waiting for you', resolved: 'Resolved', closed: 'Closed' },
  team: 'buddget team',
  you: 'You',
  unread: 'Unread',
  composer: 'Write a message',
  send: 'Send',
  attach: 'Add a screenshot or video',
  removeAttachment: (n) => `Remove image ${n}`,
  sending: 'Sending…',
  failed: 'Not sent',
  retry: 'Retry',
  closedNote: 'This conversation is closed.',
  closedNotSent: 'Not sent: this conversation is closed.',
  startNew: 'Start a new conversation',
  kindLabel: 'What is it about?',
  start: 'Send message',
  startFailed: 'That did not send. Check your connection and try again.',
  attachNotSaved: 'Your message was sent, but the screenshots did not attach. Add them in the conversation.',
  contextNote: 'We attach your app version, device and language so we can help faster.',
  attachType: 'Only photos and short videos can be attached.',
  attachSize: 'That image is over 5 MB.',
  attachCount: (max) => `Up to ${max} images per message.`,
  attachFailed: 'That file did not upload. Try again.',
  attachDuration: 'Videos can be up to 30 seconds.',
  attachVideoSize: 'That video is over 25 MB.',
  attachOneVideo: 'One video per message.',
  video: 'Video',
  topics: { problem: 'Something is wrong', question: 'A question', idea: 'An idea', billing: 'Billing & Pro' },
  messageHint: 'Tell us what happened, in your own words',
  csatAsk: 'How did we do?',
  csatUp: 'Good',
  csatDown: 'Not good',
  csatComment: 'Anything to add? (optional)',
  csatSend: 'Send feedback',
  csatThanks: 'Thanks for telling us.',
  photo: 'Photo',
  loadFailed: 'Could not load this. Try again.',
  back: 'Back',
  resolvedNote: 'Marked resolved. Reply if you still need help and it reopens.',
  openThread: 'Open conversation',
}

const ar: SupportCopy = {
  entry: 'الرسائل',
  entryHint: 'تحدّث مع فريق بادجت: مشاكل، أفكار، أسئلة',
  unreadHint: (n) => (n === 1 ? 'ردّ جديد' : n === 2 ? 'ردّان جديدان' : n <= 10 ? `${n} ردود جديدة` : `${n} ردًّا جديدًا`),
  conversations: 'الرسائل',
  newMessage: 'رسالة جديدة',
  empty: 'لا توجد محادثات بعد',
  emptyHint: 'أخبرنا عن مشكلة أو فكرة أو سؤال. يردّ عليك شخص حقيقي من الفريق هنا.',
  status: { open: 'مفتوحة', waiting: 'بانتظار ردّك', resolved: 'تم الحل', closed: 'مغلقة' },
  team: 'فريق بادجت',
  you: 'أنت',
  unread: 'غير مقروءة',
  composer: 'اكتب رسالة',
  send: 'إرسال',
  attach: 'أضف لقطة شاشة أو فيديو',
  removeAttachment: (n) => `إزالة الصورة ${n}`,
  sending: 'جارٍ الإرسال…',
  failed: 'لم تُرسل',
  retry: 'أعد المحاولة',
  closedNote: 'هذه المحادثة مغلقة.',
  closedNotSent: 'لم تُرسل: هذه المحادثة مغلقة.',
  startNew: 'ابدأ محادثة جديدة',
  kindLabel: 'عن ماذا؟',
  start: 'أرسل الرسالة',
  startFailed: 'لم تُرسل. تحقّق من الاتصال وحاول مجددًا.',
  attachNotSaved: 'أُرسلت رسالتك، لكن لقطات الشاشة لم تُرفق. أضفها في المحادثة.',
  contextNote: 'نرفق إصدار التطبيق والجهاز واللغة لنساعدك أسرع.',
  attachType: 'يمكن إرفاق الصور ومقاطع الفيديو القصيرة فقط.',
  attachSize: 'حجم الصورة أكبر من 5 ميجابايت.',
  attachCount: (max) => `حتى ${max} صور في الرسالة.`,
  attachFailed: 'لم يُرفع الملف. حاول مجددًا.',
  attachDuration: 'الفيديو حتى 30 ثانية.',
  attachVideoSize: 'حجم الفيديو أكبر من 25 ميجابايت.',
  attachOneVideo: 'فيديو واحد في الرسالة.',
  video: 'فيديو',
  topics: { problem: 'هناك مشكلة', question: 'سؤال', idea: 'فكرة', billing: 'الاشتراك والدفع' },
  messageHint: 'أخبرنا بما حدث، بكلماتك',
  csatAsk: 'كيف كانت تجربتك معنا؟',
  csatUp: 'جيدة',
  csatDown: 'غير جيدة',
  csatComment: 'تودّ إضافة شيء؟ (اختياري)',
  csatSend: 'أرسل التقييم',
  csatThanks: 'شكرًا لإخبارنا.',
  photo: 'صورة',
  loadFailed: 'تعذّر التحميل. حاول مجددًا.',
  back: 'رجوع',
  resolvedNote: 'تم وضعها كمحلولة. ردّ إن كنت ما زلت تحتاج مساعدة وستُفتح من جديد.',
  openThread: 'افتح المحادثة',
}

export function useSupportCopy(): SupportCopy {
  return useLocale().locale === 'ar' ? ar : en
}
