import { useLocale } from '@/lib/i18n'
import type { Topic } from './topics'
import type { ConversationGroup, UserStage } from './userStage'

export interface SupportCopy {
  entry: string
  entryHint: string
  inbox: string
  inboxHint: string
  unreadHint: (n: number) => string
  conversations: string
  newMessage: string
  empty: string
  emptyHint: string
  listFailed: string
  offlineList: string
  offlineSend: string
  groups: Record<ConversationGroup, string>
  stage: Record<UserStage, string>
  stageNote: Record<UserStage, string>
  solvedYes: string
  solvedNo: string
  reopenLimit: string
  closeConversation: string
  closeConfirmTitle: string
  closeConfirmBody: string
  closeConfirmKeep: string
  actionFailed: string
  sent: string
  team: string
  you: string
  unread: string
  composer: string
  send: string
  attach: string
  removeAttachment: (n: number) => string
  retryAttachment: (n: number) => string
  uploading: (n: number, pct: number) => string
  sending: string
  loading: string
  failed: string
  retry: string
  closedNotSent: string
  startNew: string
  kindLabel: string
  topics: Record<Topic, string>
  topicHints: Record<Topic, string>
  messageLabel: string
  messageHint: string
  moreChars: (n: number) => string
  pickTopic: string
  start: string
  startFailed: string
  attachNotSaved: string
  contextNote: string
  attachmentsLabel: string
  attachLimits: string
  attachType: string
  attachSize: string
  attachCount: (max: number) => string
  attachFailed: string
  attachDuration: string
  attachVideoSize: string
  attachOneVideo: string
  attachQuota: string
  attachRate: string
  video: string
  photo: string
  csatAsk: string
  csatUp: string
  csatDown: string
  csatComment: string
  csatSend: string
  csatThanks: string
  loadFailed: string
  back: string
  openThread: string
  discardTitle: string
  discardBody: string
  discard: string
  keepWriting: string
}

const en: SupportCopy = {
  entry: 'Contact support',
  entryHint: 'Report a problem, ask a question or share an idea',
  inbox: 'Your messages',
  inboxHint: 'Replies from the team, and where each one stands',
  unreadHint: (n) => (n === 1 ? '1 new reply' : `${n} new replies`),
  conversations: 'Messages',
  newMessage: 'New message',
  empty: 'No messages yet',
  emptyHint: 'Report a problem, ask a question or share an idea. A person on the team replies here.',
  listFailed: 'Your messages did not load.',
  offlineList: 'You are offline. Connect to see your messages.',
  offlineSend: 'You are offline. Connect to send.',
  groups: { reply: 'Needs your reply', open: 'Open', done: 'Resolved and closed' },
  stage: { received: 'Received', in_progress: 'We’re on it', needs_reply: 'Needs your reply', resolved: 'Resolved', closed: 'Closed' },
  stageNote: {
    received: 'A person replies, usually within a day.',
    in_progress: 'Someone on the team is working on this.',
    needs_reply: 'The team replied. Answer below so we can keep going.',
    resolved: 'Did this solve it?',
    closed: 'This conversation is closed.',
  },
  solvedYes: 'Yes, close it',
  solvedNo: 'No, I still need help',
  reopenLimit: 'This conversation was reopened 3 times. Start a new one and the team picks it up from there.',
  closeConversation: 'Close conversation',
  closeConfirmTitle: 'Close this conversation?',
  closeConfirmBody: 'You can’t reply here after closing. You can always start a new one.',
  closeConfirmKeep: 'Keep open',
  actionFailed: 'That did not go through. Try again.',
  sent: 'Message sent',
  team: 'buddget team',
  you: 'You',
  unread: 'Unread',
  composer: 'Write a reply',
  send: 'Send',
  attach: 'Add a photo or video',
  removeAttachment: (n) => `Remove attachment ${n}`,
  retryAttachment: (n) => `Upload attachment ${n} again`,
  uploading: (n, pct) => `Uploading attachment ${n}, ${pct}%`,
  sending: 'Sending…',
  loading: 'Loading',
  failed: 'Not sent',
  retry: 'Try again',
  closedNotSent: 'Not sent: this conversation is closed.',
  startNew: 'Start a new conversation',
  kindLabel: 'What’s this about?',
  topics: { problem: 'Something is wrong', question: 'A question', idea: 'An idea', billing: 'Billing & Pro' },
  topicHints: { problem: 'A bug or a wrong number', question: 'How something works', idea: 'Something to add or change', billing: 'Payments, Pro or your account' },
  messageLabel: 'Your message',
  messageHint: 'What happened, and what did you expect?',
  moreChars: (n) => (n === 1 ? '1 more character' : `${n} more characters`),
  pickTopic: 'Choose a topic to continue.',
  start: 'Send message',
  startFailed: 'That did not send. Check your connection and try again.',
  attachNotSaved: 'Your message was sent, but the attachments did not save. Add them in the conversation.',
  contextNote: 'We include your app version, device and language so we can help faster.',
  attachmentsLabel: 'Photos or a video',
  attachLimits: 'Up to 4. One video, 30 seconds at most.',
  attachType: 'Only photos and short videos can be attached.',
  attachSize: 'That photo is over 5 MB.',
  attachCount: (max) => `Up to ${max} attachments per message.`,
  attachFailed: 'That file did not upload. Tap it to try again.',
  attachDuration: 'Videos can be 30 seconds at most.',
  attachVideoSize: 'That video is over 25 MB.',
  attachOneVideo: 'One video per message.',
  attachQuota: 'You have used this month’s 100 MB of uploads. Send without it, or describe what you see.',
  attachRate: 'Too many uploads in a short time. Try again in a few minutes.',
  video: 'Video',
  photo: 'Photo',
  csatAsk: 'How did we do?',
  csatUp: 'Good',
  csatDown: 'Not good',
  csatComment: 'Anything to add? (optional)',
  csatSend: 'Send feedback',
  csatThanks: 'Thanks for telling us.',
  loadFailed: 'This conversation did not load.',
  back: 'Back',
  openThread: 'Open conversation',
  discardTitle: 'Discard this message?',
  discardBody: 'What you wrote is not saved.',
  discard: 'Discard',
  keepWriting: 'Keep writing',
}

const ar: SupportCopy = {
  entry: 'تواصل مع الدعم',
  entryHint: 'أبلغ عن مشكلة أو اسأل سؤالًا أو شارك فكرة',
  inbox: 'رسائلك',
  inboxHint: 'ردود الفريق وحالة كل رسالة',
  unreadHint: (n) => (n === 1 ? 'ردّ جديد' : n === 2 ? 'ردّان جديدان' : n <= 10 ? `${n} ردود جديدة` : `${n} ردًّا جديدًا`),
  conversations: 'الرسائل',
  newMessage: 'رسالة جديدة',
  empty: 'لا توجد رسائل بعد',
  emptyHint: 'أبلغ عن مشكلة أو اسأل سؤالًا أو شارك فكرة. يردّ عليك شخص من الفريق هنا.',
  listFailed: 'لم تُحمَّل رسائلك.',
  offlineList: 'أنت غير متصل. اتصل بالإنترنت لترى رسائلك.',
  offlineSend: 'أنت غير متصل. اتصل بالإنترنت للإرسال.',
  groups: { reply: 'بانتظار ردّك', open: 'مفتوحة', done: 'محلولة ومغلقة' },
  stage: { received: 'وصلتنا', in_progress: 'نعمل عليها', needs_reply: 'بانتظار ردّك', resolved: 'تم الحل', closed: 'مغلقة' },
  stageNote: {
    received: 'يردّ عليك شخص من الفريق، عادةً خلال يوم.',
    in_progress: 'أحد أفراد الفريق يعمل عليها الآن.',
    needs_reply: 'ردّ الفريق. أجب بالأسفل لنكمل.',
    resolved: 'هل حُلّت المشكلة؟',
    closed: 'هذه المحادثة مغلقة.',
  },
  solvedYes: 'نعم، أغلقها',
  solvedNo: 'لا، ما زلت أحتاج مساعدة',
  reopenLimit: 'أُعيد فتح هذه المحادثة 3 مرات. ابدأ محادثة جديدة وسيتابعها الفريق من هناك.',
  closeConversation: 'أغلق المحادثة',
  closeConfirmTitle: 'إغلاق هذه المحادثة؟',
  closeConfirmBody: 'لن تتمكن من الرد هنا بعد الإغلاق. يمكنك دائمًا بدء محادثة جديدة.',
  closeConfirmKeep: 'اتركها مفتوحة',
  actionFailed: 'لم يتم ذلك. حاول مجددًا.',
  sent: 'أُرسلت الرسالة',
  team: 'فريق بادجت',
  you: 'أنت',
  unread: 'غير مقروءة',
  composer: 'اكتب ردًّا',
  send: 'إرسال',
  attach: 'أضف صورة أو فيديو',
  removeAttachment: (n) => `إزالة المرفق ${n}`,
  retryAttachment: (n) => `ارفع المرفق ${n} مجددًا`,
  uploading: (n, pct) => `جارٍ رفع المرفق ${n}، ${pct}%`,
  sending: 'جارٍ الإرسال…',
  loading: 'جارٍ التحميل',
  failed: 'لم تُرسل',
  retry: 'حاول مجددًا',
  closedNotSent: 'لم تُرسل: هذه المحادثة مغلقة.',
  startNew: 'ابدأ محادثة جديدة',
  kindLabel: 'عن ماذا تريد أن تخبرنا؟',
  topics: { problem: 'هناك مشكلة', question: 'سؤال', idea: 'فكرة', billing: 'الاشتراك والدفع' },
  topicHints: { problem: 'خطأ أو رقم غير صحيح', question: 'كيف تعمل ميزة ما', idea: 'شيء تضيفه أو تغيّره', billing: 'المدفوعات والاشتراك وحسابك' },
  messageLabel: 'رسالتك',
  messageHint: 'ماذا حدث، وماذا كنت تتوقع؟',
  moreChars: (n) => (n === 1 ? 'حرف واحد إضافي' : n === 2 ? 'حرفان إضافيان' : `${n} أحرف إضافية`),
  pickTopic: 'اختر موضوعًا للمتابعة.',
  start: 'أرسل الرسالة',
  startFailed: 'لم تُرسل. تحقّق من الاتصال وحاول مجددًا.',
  attachNotSaved: 'أُرسلت رسالتك، لكن المرفقات لم تُحفظ. أضفها في المحادثة.',
  contextNote: 'نرفق إصدار التطبيق والجهاز واللغة لنساعدك أسرع.',
  attachmentsLabel: 'صور أو فيديو',
  attachLimits: 'حتى 4. فيديو واحد، 30 ثانية كحد أقصى.',
  attachType: 'يمكن إرفاق الصور ومقاطع الفيديو القصيرة فقط.',
  attachSize: 'حجم الصورة أكبر من 5 ميجابايت.',
  attachCount: (max) => `حتى ${max} مرفقات في الرسالة.`,
  attachFailed: 'لم يُرفع الملف. اضغط عليه للمحاولة مجددًا.',
  attachDuration: 'الفيديو 30 ثانية كحد أقصى.',
  attachVideoSize: 'حجم الفيديو أكبر من 25 ميجابايت.',
  attachOneVideo: 'فيديو واحد في الرسالة.',
  attachQuota: 'استخدمت حد الرفع لهذا الشهر (100 ميجابايت). أرسل بدونه أو صف ما تراه.',
  attachRate: 'رفعت ملفات كثيرة في وقت قصير. حاول بعد دقائق.',
  video: 'فيديو',
  photo: 'صورة',
  csatAsk: 'كيف كانت تجربتك معنا؟',
  csatUp: 'جيدة',
  csatDown: 'غير جيدة',
  csatComment: 'تودّ إضافة شيء؟ (اختياري)',
  csatSend: 'أرسل التقييم',
  csatThanks: 'شكرًا لإخبارنا.',
  loadFailed: 'لم تُحمَّل هذه المحادثة.',
  back: 'رجوع',
  openThread: 'افتح المحادثة',
  discardTitle: 'تجاهل هذه الرسالة؟',
  discardBody: 'ما كتبته لن يُحفظ.',
  discard: 'تجاهل',
  keepWriting: 'تابع الكتابة',
}

export function useSupportCopy(): SupportCopy {
  return useLocale().locale === 'ar' ? ar : en
}
