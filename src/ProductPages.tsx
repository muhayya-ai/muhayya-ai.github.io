import { demoFetch } from './demoApi'
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent, MouseEvent } from 'react'
import { NavLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Accessibility, Building2, Camera, ChevronDown, ClipboardCheck, Compass, ExternalLink, FileText, Mail, MessageCircle, Ruler, Search, Send, UserRound } from 'lucide-react'
import { academicSupervision, projectTeam } from './productConfig'
import arabicTranslations from './locales/ar.json'
import englishTranslations from './locales/en.json'

type ContactUser = { name: string; email: string } | null
type ContactResult = { reference: string }
type PrivacySection = {
  title: string
  paragraphs?: string[]
  items?: { label?: string; text: string }[]
  additionalParagraphs?: string[]
  subsections?: { title: string; paragraphs: string[] }[]
  regulatorySection?: boolean
}
type PrivacyCopy = {
  title: string
  subtitle: string
  introOpening: string
  introLegalBasis: string
  referencesTitle: string
  personalDataLawLink: string
  implementingRegulationsLink: string
  contentsTitle: string
  updatedLabel: string
  lastUpdated: string
  contactLink: string
  externalNewTab: string
  authorityIntro: string
  authorityLink: string
  sections: PrivacySection[]
}
type TermsInlineLink = { before: string; label: string; to: '/contact' | '/privacy'; after: string }
type TermsSection = Omit<PrivacySection, 'paragraphs'> & { paragraphs?: (string | TermsInlineLink)[] }
type TermsCopy = {
  title: string
  subtitle: string
  intro: string
  updatedLabel: string
  lastUpdated: string
  contentsTitle: string
  sections: TermsSection[]
}
type AccessibilityCopy = TermsCopy & {
  missionStatement: string
  referenceTitle: string
  referenceLink: string
  referenceTarget: string
  externalNewTab: string
  feedbackHeading: string
  feedbackDescription: string
  feedbackAction: string
}

const SDAIA_REGULATIONS_URL = 'https://sdaia.gov.sa/ar/SDAIA/about/Documents/ExecutiveRegulationsAr.pdf'
const SDAIA_PERSONAL_DATA_LAW_URL = 'https://sdaia.gov.sa/ar/SDAIA/about/Documents/PersonalData.pdf'
const SDAIA_WEBSITE_URL = 'https://sdaia.gov.sa/'
const WCAG22_URL = 'https://www.w3.org/TR/WCAG22/'

function LinkedInMark() {
  return <svg width="20" height="20" viewBox="1.85 2.625 20 20" fill="none" aria-hidden="true">
    <path d="M4.5 10v9M9.5 19v-9h3v1.3c.7-1 1.8-1.6 3.3-1.6 2.8 0 4.2 1.8 4.2 4.8V19h-3.2v-4.5c0-1.5-.5-2.3-1.8-2.3-1.4 0-2.2 1-2.2 2.5V19H9.5Z" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/>
    <circle cx="4.5" cy="6.5" r="1.25" stroke="currentColor" strokeWidth="1.7"/>
  </svg>
}

const contactCategories = ['general', 'technical', 'improvement', 'accessibility', 'assessment_reports', 'privacy', 'other'] as const
type ContactCategory = typeof contactCategories[number]
const privacyRequestTypes = ['copy', 'correction', 'destruction', 'withdraw_consent', 'contact'] as const
type PrivacyRequestType = typeof privacyRequestTypes[number]

const contactCopy = {
  ar: {
    title: 'تواصل معنا',
    heading: 'كيف يمكننا مساعدتك؟',
    description: 'نسعد باستفساراتك ومقترحاتك، ونتطلّع إلى تطوير تجربة مُهَيَّأ بما يلبّي احتياجاتك.',
    name: 'الاسم الكامل',
    email: 'البريد الإلكتروني',
    category: 'نوع الرسالة',
    subject: 'الموضوع',
    message: 'الرسالة',
    attachment: 'مرفق داعم (اختياري)',
    attachmentHint: 'يمكنك إرفاق صورة أو ملف PDF بحجم لا يتجاوز 5 ميغابايت.',
    send: 'إرسال الرسالة',
    sending: 'جارٍ إرسال الرسالة…',
    required: 'يرجى تعبئة الحقول المطلوبة.',
    nameValidation: 'يرجى إدخال اسم مكوّن من حرفين على الأقل.',
    validEmail: 'يرجى إدخال بريد إلكتروني صحيح.',
    subjectValidation: 'يرجى إدخال موضوع من 3 أحرف على الأقل.',
    messageLength: 'يرجى كتابة رسالة من 10 أحرف على الأقل.',
    fileSize: 'يجب ألا يتجاوز حجم المرفق 5 ميغابايت.',
    submitError: 'تعذّر إرسال رسالتك الآن. تحقّق من اتصالك وحاول مرة أخرى.',
    confirmation: 'شكرًا لتواصلك مع مُهَيَّأ. تمّ استلام رسالتك بنجاح.',
    reference: 'الرقم المرجعي لرسالتك',
    accessibilityDetails: 'تفاصيل اختيارية عن مشكلة إمكانيّة الوصول',
    affectedPage: 'الصفحة المتأثرة',
    browser: 'المتصفح',
    device: 'الجهاز',
    assistiveTechnology: 'التقنية المساعدة المستخدمة',
    channels: 'قنوات التواصل الرسمية',
    channelLoadError: 'تعذّر تحميل قنوات التواصل الإضافية؛ يمكنك استخدام النموذج لإرسال رسالتك.',
    home: 'الصفحة الرئيسية',
    categories: {
      general: 'استفسار عام',
      technical: 'مشكلة تقنيّة',
      improvement: 'اقتراح تطوير',
      accessibility: 'مشكلة في إمكانيّة الوصول',
      assessment_reports: 'استفسار عن التقييمات والتقارير',
      privacy: 'الخصوصيّة وحماية البيانات الشخصيّة',
      other: 'أخرى',
    },
  },
  en: {
    title: 'Contact Us',
    heading: 'How Can We Help You?',
    description: 'We welcome your questions and suggestions as we continue improving the MUHAYYA experience to meet your needs.',
    name: 'Full name',
    email: 'Email address',
    category: 'Message category',
    subject: 'Subject',
    message: 'Message',
    attachment: 'Supporting attachment (optional)',
    attachmentHint: 'Attach an image or PDF no larger than 5 MB.',
    send: 'Send message',
    sending: 'Sending message…',
    required: 'Please complete the required fields.',
    nameValidation: 'Please enter a name with at least 2 characters.',
    validEmail: 'Please enter a valid email address.',
    subjectValidation: 'Please enter a subject of at least 3 characters.',
    messageLength: 'Please enter a message of at least 10 characters.',
    fileSize: 'The attachment must be 5 MB or smaller.',
    submitError: 'Your message could not be sent. Check your connection and try again.',
    confirmation: 'Thank you for contacting MUHAYYA. Your message has been received successfully.',
    reference: 'Your message reference',
    accessibilityDetails: 'Optional accessibility issue details',
    affectedPage: 'Affected page',
    browser: 'Browser',
    device: 'Device',
    assistiveTechnology: 'Assistive technology used',
    channels: 'Official contact channels',
    channelLoadError: 'Additional contact channels could not be loaded. You can still send a message using this form.',
    home: 'Home',
    categories: {
      general: 'General Inquiry',
      technical: 'Technical Issue',
      improvement: 'Improvement Suggestion',
      accessibility: 'Accessibility Issue',
      assessment_reports: 'Assessment and Report Inquiry',
      privacy: 'Privacy and Personal Data Protection',
      other: 'Other',
    },
  },
} as const

const helpCategories = [
  { id: 'gettingStarted', ar: 'البدء باستخدام مُهَيَّأ', en: 'Getting Started' },
  { id: 'facility', ar: 'المنشأة وإعداداتها', en: 'Facility and Settings' },
  { id: 'assessments', ar: 'إنشاء التقييمات', en: 'Creating Assessments' },
  { id: 'photography', ar: 'التصوير ورفع الصور', en: 'Photography and Image Uploads' },
  { id: 'measurements', ar: 'القياسات والتحقّق', en: 'Measurements and Verification' },
  { id: 'results', ar: 'النتائج والتقارير', en: 'Results and Reports' },
  { id: 'account', ar: 'الحساب والإعدادات', en: 'Account and Preferences' },
  { id: 'accessibility', ar: 'إمكانيّة الوصول', en: 'Accessibility' },
] as const

const helpArticles = [
  { id: 'start', category: 'gettingStarted', ar: 'كيف أبدأ تقييمًا جديدًا؟', en: 'How do I start a new assessment?', answerAr: 'سجّل الدخول، ثم اختر «تقييم جديد» وأدخل اسم التقييم. حدّد فئة الوصول التي تريد تقييمها واتبع خطوات إنشاء المسودة. يتطلب التقييم حسابًا، بينما لا يتطلب إرسال رسالة الدعم إنشاء حساب.', answerEn: 'Sign in, select “New Assessment,” and enter an assessment name. Choose the accessibility feature you want to assess and follow the steps to create a draft. Assessments require an account; contacting support does not.' },
  { id: 'facilityChoice', category: 'facility', ar: 'كيف أختار المرفق المراد تقييمه؟', en: 'How do I choose a facility to assess?', answerAr: 'يُربط التقييم بالمنشأة المسجّلة في حسابك. راجع بياناتها من «إعدادات المنشأة» قبل إنشاء التقييم. يدعم التسجيل منشأة واحدة لكل حساب.', answerEn: 'Assessments are associated with the facility registered to your account. Review it in “Facility Settings” before creating an assessment. Registration supports one facility per account.' },
  { id: 'photos', category: 'photography', ar: 'كيف ألتقط صورًا مناسبة للتقييم؟', en: 'How do I take useful assessment photos?', answerAr: 'صوّر العنصر كاملًا ومسار الوصول المحيط به، وتجنّب قصّ الأبواب أو العتبات أو أجزاء المسار. اختر صورًا واضحة ومحدّثة، ولا ترفع صورًا لا تملك الإذن باستخدامها.', answerEn: 'Capture the entire feature and its approach route. Avoid cropping doors, thresholds, or parts of the route. Use clear, current images and upload only photos you are authorized to use.' },
  { id: 'measurements', category: 'measurements', ar: 'لماذا يحتاج النظام إلى قياس إضافي؟', en: 'Why does the system need an additional measurement?', answerAr: 'قد لا تكفي الصورة لتحديد قياس موثوق. أدخل القياسات التي تحقّقت منها ميدانيًا فقط، واترك غير المتاح دون تخمين.', answerEn: 'A photo may not provide enough evidence for a reliable measurement. Enter only measurements you have checked on site; do not guess.' },
  { id: 'resume', category: 'assessments', ar: 'كيف أستكمل تقييمًا محفوظًا؟', en: 'How do I continue a saved assessment?', answerAr: 'افتح «سجل التقييمات» واختر «استكمال التقييم» بجانب المسودة. ستعود إلى آخر خطوة حُفظت بنجاح.', answerEn: 'Open “Assessment History” and select “Resume Assessment” beside the draft. You will return to the last successfully saved step.' },
  { id: 'statuses', category: 'results', ar: 'ماذا تعني حالات نتائج التقييم؟', en: 'What do assessment result statuses mean?', answerAr: 'توضح الحالة ما إذا كان التقييم مسودة أو مكتملًا أو يحتاج إلى معلومات إضافية. لا تعني حالة الاكتمال اعتمادًا رسميًّا، وتبقى القياسات والنتائج بحاجة إلى تحقّق مناسب.', answerEn: 'A status indicates whether an assessment is a draft, completed, or needs additional information. A completed status does not constitute official certification, and measurements and findings still require appropriate verification.' },
  { id: 'certification', category: 'results', ar: 'ما الفرق بين التقييم الأوليّ والاعتماد الرسمي؟', en: 'How does a preliminary assessment differ from official certification?', answerAr: 'التقييم الأولي أداة لدعم القرار ولا يحل محل التقييم الميداني المتخصص أو شهادة الاعتماد الرسمية.', answerEn: 'A preliminary assessment supports decision-making. It does not replace a specialist on-site assessment or official certification.' },
  { id: 'report', category: 'reports', ar: 'كيف أحمّل تقرير التقييم؟', en: 'How do I download an assessment report?', answerAr: 'افتح «التقارير»، ثم اختر إنشاء التقرير أو تنزيله بجانب التقييم. يُنشأ التقرير من السجل المحفوظ، وتبقى نتائجه الأولية غير بديلة عن التحقق المتخصص.', answerEn: 'Open “Reports,” then choose to create or download a report beside the assessment. The report is generated from the saved record; preliminary results do not replace professional verification.' },
  { id: 'recommendations', category: 'improvements', ar: 'كيف أتابع تنفيذ التوصيات؟', en: 'How do I track recommendation implementation?', answerAr: 'راجع فرص التحسين الواردة في نتائج التقييم، وسجّل الإجراءات ومواعيدها ضمن سجلات منشأتك لمتابعة التقدّم.', answerEn: 'Review improvement opportunities in assessment results and record actions and dates in your facility’s records to track progress.' },
  { id: 'reassess', category: 'improvements', ar: 'كيف أعيد تقييم المنشأة بعد التحسين؟', en: 'How do I reassess a facility after improvements?', answerAr: 'ابدأ تقييمًا جديدًا وارفع أدلة حديثة. لا تُعد استخدام الصور القديمة بوصفها دليلًا على الحالة الحالية؛ وسيبقى التقييم السابق محفوظًا كسجل مستقل.', answerEn: 'Start a new assessment and provide current evidence. Do not reuse old photos as proof of current conditions; the earlier assessment remains a separate record.' },
  { id: 'editFacility', category: 'facility', ar: 'كيف أعدّل بيانات منشأتي؟', en: 'How do I update my facility details?', answerAr: 'افتح «إعدادات المنشأة»، وعدّل الحقول المطلوبة، ثم احفظ التغييرات. يظل رقم مُهَيَّأ للمنشأة معرّفًا ثابتًا ولا يمكن تعديله.', answerEn: 'Open “Facility Settings,” edit the relevant fields, and save. The MUHAYYA Facility ID is permanent and cannot be changed.' },
  { id: 'facilityId', category: 'facility', ar: 'ما الرقم التعريفيّ الخاص بمُهَيَّأ؟', en: 'What is the MUHAYYA Facility ID?', answerAr: 'هو معرّف فريد يظهر في بيانات المنشأة المسجّلة. يمكنك نسخه من صفحة إعدادات المنشأة؛ ولا يمثل رقمًا حكوميًا أو إثبات تسجيل رسمي.', answerEn: 'It is a unique identifier shown in your registered facility details. You can copy it from Facility Settings; it is not a government number or proof of official registration.' },
  { id: 'accessibilityPrefs', category: 'accessibility', ar: 'كيف أغيّر إعدادات إمكانيّة الوصول؟', en: 'How do I change accessibility preferences?', answerAr: 'افتح زر «إمكانيّة الوصول» لتكبير النص، أو زيادة التباين وتباعد النصوص، أو تقليل الحركة. تُحفظ التفضيلات في المتصفح على هذا الجهاز.', answerEn: 'Open the “Accessibility” control to enlarge text, increase contrast or text spacing, or reduce motion. Preferences are saved in this browser on this device.' },
  { id: 'technicalIssue', category: 'account', ar: 'كيف أبلّغ عن مشكلة تقنيّة؟', en: 'How do I report a technical issue?', answerAr: 'استخدم صفحة «تواصل معنا» واختر «مشكلة تقنيّة». اذكر الصفحة والخطوات التي أدّت إلى المشكلة، وتجنّب تضمين كلمات المرور أو معلومات حسّاسة.', answerEn: 'Use “Contact Us” and choose “Technical Issue.” Include the page and steps that led to the problem; do not include passwords or sensitive information.' },
] as const

const termsContent: Record<'ar' | 'en', TermsCopy> = {
  ar: {
    title: 'شروط الاستخدام',
    subtitle: 'وضوحٌ في الحقوق، ومسؤوليّةٌ في الاستخدام.',
    intro: 'نحرص في مُهَيَّأ على بناء علاقة قائمة على الوضوح والثقة مع مستخدمينا. وتحدّد هذه الشروط إطار استخدام المنصّة، والحقوق والالتزامات المرتبطة بها، بما يحفظ حقوق الأطراف، ويدعم توظيف خدمات مُهَيَّأ وفق غايتها في دعم تقييم إمكانيّة الوصول وتحسينها.',
    updatedLabel: 'آخر تحديث:',
    lastUpdated: '٢٥ نوفمبر ٢٠٢٦م',
    contentsTitle: 'محتويات الشروط',
    sections: [
      {
        title: '١. نطاق شروط الاستخدام',
        paragraphs: ['تسري هذه الشروط على مستخدمي مُهَيَّأ، وتشمل استخدام المنصّة وخدماتها، وإنشاء الحسابات، وتسجيل المنشآت، وإجراء التقييمات، وإعداد التقارير، والاستفادة من الخصائص المرتبطة بها.'],
      },
      {
        title: '٢. طبيعة المنصّة والغرض منها',
        paragraphs: [
          'مُهَيَّأ مشروع أكاديمي طُوّر ضمن مشروع تخرّج في تخصّص علم البيانات بجامعة أم القرى، بهدف توظيف تقنيات الذكاء الاصطناعي والرؤية الحاسوبيّة لدعم التقييم الأوليّ لإمكانيّة الوصول لمستخدمي الكراسي المتحرّكة.',
          'تهدف المنصّة إلى مساعدة مسؤولي المنشآت على التعرّف على العوائق المحتملة، وتنظيم نتائج التقييم، وتحديد فرص التحسين بما يدعم بناء بيئة أكثر إتاحةً وشمولًا.',
        ],
      },
      {
        title: '٣. الحساب ومسؤوليّة المستخدم',
        paragraphs: [
          'يلتزم المستخدم بتقديم معلومات صحيحة عند إنشاء الحساب وتسجيل المنشأة، والمحافظة على سريّة بيانات الدخول، وعدم إتاحة الحساب لأشخاص غير مصرّح لهم باستخدامه.',
          { before: 'كما يُرجى إبلاغ ', label: 'فريق مُهَيَّأ', to: '/contact', after: ' عند الاشتباه في أيّ استخدام غير مصرّح به للحساب.' },
        ],
      },
      {
        title: '٤. الصور والبيانات المدخلة',
        paragraphs: [
          'يلتزم المستخدم برفع الصور والمعلومات التي يملك الحقّ أو الصلاحيّة لاستخدامها، والتأكّد من ارتباطها بالغرض من التقييم.',
          'ويتحمّل المستخدم مسؤوليّة دقّة القياسات والملاحظات والبيانات التي يُدخلها، مع مراعاة خصوصيّة الآخرين وتجنّب رفع محتوى يتضمّن بيانات شخصيّة لا تستدعيها عمليّة التقييم.',
        ],
      },
      {
        title: '٥. نتائج التقييم والتقارير',
        paragraphs: [
          'تعتمد نتائج التقييم على البيانات والصور والقياسات المتاحة، والمعايير المطبّقة ضمن نطاق المنصّة.',
          'وقد تتأثّر دقّة النتائج بجودة الصور، واكتمال المعلومات، وظروف التصوير، والقيود التقنيّة المرتبطة بعمليّة التحليل.',
          'يقدّم مُهَيَّأ تقييمًا أوليًّا داعمًا لاتخاذ القرار، ولا يُعدّ التقرير شهادة اعتماد رسميّة أو بديلًا عن التقييم الميداني المتخصّص.',
        ],
      },
      {
        title: '٦. الاستخدام المسؤول والمحظور',
        paragraphs: ['يلتزم المستخدم باستخدام المنصّة للأغراض المشروعة والمتوافقة مع طبيعة خدماتها.', 'ويُمنع استخدام مُهَيَّأ في أيّ من الممارسات الآتية:'],
        items: [
          { text: 'محاولة الوصول غير المصرّح به إلى الحسابات أو البيانات.' },
          { text: 'تعطيل المنصّة أو التأثير في سلامة خدماتها.' },
          { text: 'تقديم معلومات مضلّلة أو التلاعب بنتائج التقييم.' },
          { text: 'رفع محتوى مخالف للأنظمة أو منتهك لحقوق الآخرين.' },
          { text: 'استخدام التقارير على أنّها شهادات اعتماد رسميّة.' },
        ],
      },
      {
        title: '٧. حقوق الملكيّة الفكريّة',
        paragraphs: [
          'تُحترم حقوق الملكيّة الفكريّة المرتبطة باسم مُهَيَّأ وهويّته البصريّة وتصميمه ومحتواه ومكوّناته البرمجيّة، وفق الحقوق والتراخيص والسياسات المؤسسيّة ذات الصلة.',
          'ولا يترتّب على استخدام المنصّة انتقال أيّ من هذه الحقوق إلى المستخدم.',
          'كما يحتفظ أصحاب المحتوى والبيانات والمصادر الخارجيّة بحقوقهم وفق شروط الاستخدام والتراخيص الخاصّة بها.',
        ],
      },
      {
        title: '٨. الخصوصيّة وحماية البيانات',
        paragraphs: [
          { before: 'تخضع معالجة البيانات الشخصيّة المرتبطة باستخدام مُهَيَّأ للممارسات الموضّحة في ', label: 'سياسة الخصوصيّة', to: '/privacy', after: '.' },
          'ويمكن للمستخدم الرجوع إليها للتعرّف على أنواع البيانات التي تتمّ معالجتها، وأغراض استخدامها، وآليّات حمايتها، والحقوق المرتبطة بها.',
        ],
      },
      {
        title: '٩. تحديث الشروط',
        paragraphs: [
          'قد تُحدّث هذه الشروط بما يتناسب مع تطوّر المنصّة وخدماتها أو التغيّرات في المتطلّبات النظاميّة ذات الصلة.',
          'ويُوضّح تاريخ آخر تحديث في بداية هذه الصفحة، مع إشعار المستخدمين بالتغييرات الجوهريّة عند الاقتضاء.',
        ],
      },
      {
        title: '١٠. التواصل والاستفسارات',
        paragraphs: [
          { before: 'يسعد فريق مُهَيَّأ استقبال الاستفسارات والملاحظات المتعلّقة بشروط الاستخدام عبر صفحة «', label: 'تواصل معنا', to: '/contact', after: '».' },
        ],
      },
    ],
  },
  en: {
    title: 'Terms of Use',
    subtitle: 'Clarity in Rights, Responsibility in Use.',
    intro: 'At MUHAYYA, we strive to build a relationship with our users founded on clarity and trust. These terms establish the framework for using the platform and define the associated rights and obligations, protecting the rights of all parties and supporting the use of MUHAYYA’s services for their intended purpose of assessing and improving accessibility.',
    updatedLabel: 'Last updated:',
    lastUpdated: 'November 25, 2026',
    contentsTitle: 'Contents',
    sections: [
      {
        title: '1. Scope of the Terms of Use',
        paragraphs: ['These terms apply to MUHAYYA users and cover use of the platform and its services, account creation, facility registration, assessments, reports, and related features.'],
      },
      {
        title: '2. Nature and Purpose of the Platform',
        paragraphs: [
          'MUHAYYA is an academic project developed as a Data Science graduation project at Umm Al-Qura University. It aims to use artificial intelligence and computer vision to support preliminary accessibility assessments for wheelchair users.',
          'The platform helps facility managers identify potential barriers, organize assessment findings, and identify opportunities for improvement to support a more accessible and inclusive environment.',
        ],
      },
      {
        title: '3. Account and User Responsibilities',
        paragraphs: [
          'Users must provide accurate information when creating an account and registering a facility, keep their sign-in details confidential, and not allow unauthorized people to use their account.',
          { before: 'Please notify the ', label: 'MUHAYYA team', to: '/contact', after: ' if you suspect that your account has been used without authorization.' },
        ],
      },
      {
        title: '4. Uploaded Images and Submitted Data',
        paragraphs: [
          'Users may upload only images and information they have the right or authorization to use, and should ensure that they relate to the assessment.',
          'Users are responsible for the accuracy of measurements, notes, and other data they enter. They should respect others’ privacy and avoid uploading content containing Personal Data that is not needed for the assessment.',
        ],
      },
      {
        title: '5. Assessment Results and Reports',
        paragraphs: [
          'Assessment results are based on the available data, images, measurements, and standards applied within the platform’s scope.',
          'Accuracy may be affected by image quality, completeness of information, photography conditions, and technical limitations of the analysis.',
          'MUHAYYA provides preliminary assessments to support decision-making. A report is not an official certification or a substitute for a specialist on-site assessment.',
        ],
      },
      {
        title: '6. Responsible and Prohibited Use',
        paragraphs: ['Users must use the platform for lawful purposes consistent with the nature of its services.', 'MUHAYYA must not be used for any of the following:'],
        items: [
          { text: 'Attempting to access accounts or data without authorization.' },
          { text: 'Disrupting the platform or affecting the integrity of its services.' },
          { text: 'Providing misleading information or manipulating assessment results.' },
          { text: 'Uploading content that violates applicable rules or infringes the rights of others.' },
          { text: 'Presenting reports as official certifications.' },
        ],
      },
      {
        title: '7. Intellectual Property Rights',
        paragraphs: [
          'Intellectual property rights associated with MUHAYYA’s name, visual identity, design, content, and software components are respected, subject to relevant rights, licenses, and institutional policies.',
          'Using the platform does not transfer any of these rights to the user.',
          'Owners retain their rights to external content, data, and sources under their respective terms of use and licenses.',
        ],
      },
      {
        title: '8. Privacy and Data Protection',
        paragraphs: [
          { before: 'The processing of Personal Data associated with the use of MUHAYYA is governed by the practices described in the ', label: 'Privacy Policy', to: '/privacy', after: '.' },
          'Users can consult the Privacy Policy to learn about the types of data processed, the purposes of its use, how it is protected, and the rights associated with it.',
        ],
      },
      {
        title: '9. Updates to the Terms',
        paragraphs: [
          'These terms may be updated to reflect developments to the platform and its services or changes to relevant legal requirements.',
          'The date of the latest update is shown at the beginning of this page, and users will be notified of material changes where appropriate.',
        ],
      },
      {
        title: '10. Contact and Inquiries',
        paragraphs: [
          { before: 'The MUHAYYA team welcomes questions and feedback about these Terms of Use through the “', label: 'Contact Us', to: '/contact', after: '” page.' },
        ],
      },
    ],
  },
}

const legalContent = {
  accessibility: {
    ar: {
      title: 'بيان إمكانيّة الوصول',
      subtitle: 'الوصول حقّ، في المكان وفي التقنية.',
      intro: 'نؤمن في مُهَيَّأ بأن اختلاف قدرات الإنسان واحتياجاته ينبغي أن يكون منطلقًا للتصميم، لا عائقًا أمام الاستخدام. لذلك، نضع إمكانيّة الوصول ضمن أولويّات تطوير المنصّة، ونسعى إلى توفير تجربة رقميّة تدعم استقلاليّة المستخدم، وتتيح له الوصول إلى المعلومات والخدمات بيسر ووضوح.',
      missionStatement: 'لا يقتصر دور مُهَيَّأ على تهيئة المرافق للإنسان، بل يمتدّ إلى تهيئة التقنية نفسها لتكون متاحةً للجميع.',
      updatedLabel: 'آخر تحديث:',
      lastUpdated: '٢٥ نوفمبر ٢٠٢٦م',
      contentsTitle: 'محتويات البيان',
      referenceTitle: 'المرجعيّة التقنيّة — W3C',
      referenceLink: 'إرشادات إمكانيّة الوصول إلى محتوى الويب (WCAG 2.2)',
      referenceTarget: 'مستوى المطابقة المستهدف: AA',
      externalNewTab: 'يفتح في علامة تبويب جديدة',
      feedbackHeading: 'تجربتك تُهمّنا.',
      feedbackDescription: 'ساعدنا في جعل مُهَيَّأ أكثر إتاحةً للجميع.',
      feedbackAction: 'الإبلاغ عن عائق في إمكانيّة الوصول',
      sections: [
        {
          title: '١. التزامنا بإمكانيّة الوصول',
          paragraphs: [
            'تُعدّ إمكانيّة الوصول جزءًا أساسيًّا من رؤية مُهَيَّأ ومبادئ تصميمه، ونسعى إلى مراعاتها في مختلف مراحل تطوير المنصّة، بدءًا من تصميم الواجهات ووصولًا إلى التفاعل مع الخدمات والمعلومات.',
            'ويهدف هذا الالتزام إلى تقليل العوائق الرقميّة وتوفير تجربة أكثر شمولًا، بما يراعي الاحتياجات البصريّة والسمعيّة والحركيّة والإدراكيّة للمستخدمين.',
          ],
        },
        {
          title: '٢. المعايير والإرشادات المعتمدة في التطوير',
          paragraphs: [
            'يسترشد مُهَيَّأ بإرشادات إمكانيّة الوصول إلى محتوى الويب (WCAG 2.2)، الصادرة عن اتّحاد شبكة الويب العالميّة (W3C)، ويستهدف المستوى AA في تطوير تجربته الرقميّة.',
            'وتقوم هذه الإرشادات على أربعة مبادئ أساسيّة:',
          ],
          items: [
            { label: 'قابليّة الإدراك:', text: 'تقديم المعلومات بطرق يمكن للمستخدمين إدراكها.' },
            { label: 'قابليّة التشغيل:', text: 'إتاحة التفاعل مع عناصر الواجهة بوسائل مختلفة.' },
            { label: 'قابليّة الفهم:', text: 'تقديم محتوى واضح وتجربة استخدام متّسقة.' },
            { label: 'المتانة:', text: 'دعم التوافق مع المتصفّحات والتقنيات المساعدة.' },
          ],
          additionalParagraphs: [
            'ويمثّل المستوى AA هدفًا لتطوير إمكانيّة الوصول في المنصّة، ولا يُعدّ هذا البيان إقرارًا بالمطابقة الكاملة أو شهادة اعتماد رسميّة.',
          ],
        },
        {
          title: '٣. خصائص إمكانيّة الوصول',
          paragraphs: [
            'توفّر المنصّة مجموعة من التفضيلات التي تساعد المستخدم على تخصيص تجربته بما يتناسب مع احتياجاته، وتشمل:',
          ],
          items: [
            { text: 'تكبير النصوص من لوحة إمكانيّة الوصول؛ وتتيح واجهات المنصّة الداخليّة خيارات تصل إلى ٢٠٠٪، بينما تتيح الواجهات العامّة التكبير إلى ١٢٥٪.' },
            { text: 'تفعيل تفضيل التباين الأعلى للألوان في عناصر الواجهة التي تدعمه.' },
            { text: 'تعديل تباعد النصوص.' },
            { text: 'تقليل الحركة والمؤثّرات البصريّة.' },
            { text: 'استعادة التفضيلات الافتراضيّة.' },
          ],
          additionalParagraphs: [
            'ويُطبّق تكبير النص من تفضيلات المنصّة، وهو منفصل عن تكبير الصفحة في المتصفّح.',
            'ويمكن الوصول إلى هذه الخصائص من خلال لوحة «إمكانيّة الوصول» المتاحة في واجهات المنصّة.',
          ],
        },
        {
          title: '٤. التنقّل والتقنيات المساعدة',
          paragraphs: [
            'تراعي واجهات مُهَيَّأ مبادئ التنقّل باستخدام لوحة المفاتيح، والتفاعل مع قارئات الشاشة والتقنيات المساعدة، من خلال:',
          ],
          items: [
            { text: 'تنظيم المحتوى باستخدام عناصر وعناوين دلاليّة.' },
            { text: 'توفير مؤشّرات مرئيّة للتركيز أثناء التنقّل.' },
            { text: 'إتاحة روابط لتجاوز عناصر التنقّل والوصول إلى المحتوى الرئيسيّ.' },
            { text: 'توفير تسميات واضحة لعناصر التحكّم والنماذج.' },
            { text: 'مراعاة ترتيب القراءة والتنقّل بين عناصر الواجهة.' },
          ],
        },
        {
          title: '٥. وضوح المحتوى وتيسير الاستخدام',
          paragraphs: [
            'يراعي مُهَيَّأ تقديم المعلومات والتعليمات بأسلوب واضح ومنظّم، مع المحافظة على اتّساق الواجهات والمصطلحات المستخدمة في مختلف صفحات المنصّة.',
            'كما نسعى إلى عدم الاعتماد على اللون وحده في إيصال المعلومات المهمّة، وتوضيح حالات التقييم والتنبيهات ورسائل الخطأ باستخدام النصوص والمؤشّرات البصريّة المناسبة.',
          ],
        },
        {
          title: '٦. النماذج والتقارير',
          paragraphs: [
            'تراعي نماذج المنصّة وضوح الحقول والتعليمات ورسائل التحقّق، بما يساعد المستخدم على إدخال المعلومات واستكمال إجراءات التقييم.',
            'وتُتاح التقارير بصيغة PDF للتنزيل، مع مراعاة وضوح المحتوى وتنظيم المعلومات ودعم اللغتين العربيّة والإنجليزيّة.',
          ],
        },
        {
          title: '٧. التوافق مع الأجهزة واللغات',
          paragraphs: [
            'يدعم مُهَيَّأ اللغتين العربيّة والإنجليزيّة، مع مراعاة اتّجاه القراءة المناسب لكلّ لغة.',
            'كما يراعي تصميم المنصّة اختلاف أحجام الشاشات، بما يتيح استخدامها عبر أجهزة الحاسب والأجهزة اللوحيّة والهواتف الذكيّة.',
          ],
        },
        {
          title: '٨. التحسين المستمرّ',
          paragraphs: [
            'نتعامل مع إمكانيّة الوصول بوصفها عمليّة مستمرّة، ونسعى إلى تحسين تجربة المنصّة من خلال مراجعة الواجهات، واختبار خصائص الاستخدام، والاستفادة من ملاحظات المستخدمين.',
            'وقد تختلف بعض جوانب التجربة بحسب الجهاز أو المتصفّح أو التقنيّة المساعدة المستخدمة، وهو ما نأخذه في الاعتبار ضمن جهود التحسين.',
          ],
        },
        {
          title: '٩. الملاحظات والإبلاغ عن عوائق الوصول',
          paragraphs: [
            'تُسهم ملاحظات المستخدمين في جعل مُهَيَّأ أكثر إتاحةً وشمولًا.',
            {
              before: 'إذا واجهت عائقًا أثناء استخدام المنصّة، يمكنك إبلاغ فريق مُهَيَّأ عبر صفحة «',
              label: 'تواصل معنا',
              to: '/contact',
              after: '»، مع توضيح الصفحة أو الخاصيّة التي واجهت فيها الصعوبة، ووصف المشكلة بما يساعدنا على فهمها ومعالجتها.',
            },
            'نسعى إلى الاستفادة من هذه الملاحظات في تحسين التجربة الرقميّة وتيسير الوصول للجميع.',
          ],
        },
      ],
    },
    en: {
      title: 'Accessibility Statement',
      subtitle: 'Accessibility Is a Right, in Both Places and Technology.',
      intro: 'At MUHAYYA, we believe that the diversity of human abilities and needs should guide design rather than become a barrier to use. We therefore place accessibility among our development priorities, striving to provide a digital experience that supports user independence and enables clear and convenient access to information and services.',
      missionStatement: 'MUHAYYA’s role extends beyond making physical facilities more accessible. It also strives to make technology itself accessible to everyone.',
      updatedLabel: 'Last updated:',
      lastUpdated: 'November 25, 2026',
      contentsTitle: 'Contents',
      referenceTitle: 'Technical Reference — W3C',
      referenceLink: 'Web Content Accessibility Guidelines (WCAG 2.2)',
      referenceTarget: 'Target Conformance Level: AA',
      externalNewTab: 'Opens in a new tab',
      feedbackHeading: 'Your Experience Matters.',
      feedbackDescription: 'Help us make MUHAYYA more accessible to everyone.',
      feedbackAction: 'Report an Accessibility Barrier',
      sections: [
        {
          title: '1. Our Commitment to Accessibility',
          paragraphs: [
            'Accessibility is an essential part of MUHAYYA’s vision and design principles. We strive to consider it throughout the platform’s development, from interface design to interaction with services and information.',
            'This commitment aims to reduce digital barriers and provide a more inclusive experience that considers users’ visual, auditory, motor, and cognitive needs.',
          ],
        },
        {
          title: '2. Accessibility Standards and Development Guidelines',
          paragraphs: [
            'MUHAYYA is guided by the Web Content Accessibility Guidelines (WCAG) 2.2, published by the World Wide Web Consortium (W3C), and targets Level AA in developing its digital experience.',
            'These guidelines are based on four fundamental principles:',
          ],
          items: [
            { label: 'Perceivable:', text: 'Presenting information in ways users can perceive.' },
            { label: 'Operable:', text: 'Enabling interaction with interface elements through different means.' },
            { label: 'Understandable:', text: 'Providing clear content and a consistent user experience.' },
            { label: 'Robust:', text: 'Supporting compatibility with browsers and assistive technologies.' },
          ],
          additionalParagraphs: [
            'Level AA is a development target. This statement does not assert full conformance or constitute official certification.',
          ],
        },
        {
          title: '3. Accessibility Features',
          paragraphs: [
            'The platform offers preferences that help users tailor their experience to their needs, including:',
          ],
          items: [
            { text: 'Enlarging text through the Accessibility panel, with options up to 200% in authenticated interfaces and 125% on public pages.' },
            { text: 'Enabling higher contrast on interface elements that support the preference.' },
            { text: 'Adjusting text spacing.' },
            { text: 'Reducing motion and visual effects.' },
            { text: 'Restoring default preferences.' },
          ],
          additionalParagraphs: [
            'The platform text-size preference is separate from browser page zoom.',
            'These features are available through the Accessibility panel in the platform interfaces.',
          ],
        },
        {
          title: '4. Navigation and Assistive Technologies',
          paragraphs: [
            'MUHAYYA’s interfaces take into account keyboard navigation and interaction with screen readers and assistive technologies through:',
          ],
          items: [
            { text: 'Structuring content with semantic elements and headings.' },
            { text: 'Providing visible focus indicators during navigation.' },
            { text: 'Providing links to bypass navigation and reach the main content.' },
            { text: 'Providing clear labels for controls and forms.' },
            { text: 'Considering the reading order and navigation between interface elements.' },
          ],
        },
        {
          title: '5. Content Clarity and Ease of Use',
          paragraphs: [
            'MUHAYYA aims to present information and instructions clearly and in an organized way, while maintaining consistency in interfaces and terminology across the platform.',
            'We also aim not to rely on color alone to communicate important information, and to clarify assessment statuses, alerts, and error messages using appropriate text and visual indicators.',
          ],
        },
        {
          title: '6. Forms and Reports',
          paragraphs: [
            'Platform forms are designed with clear fields, instructions, and validation messages to help users enter information and complete assessment steps.',
            'Reports are available as downloadable PDF files, with organized content and support for Arabic and English.',
          ],
        },
        {
          title: '7. Device and Language Compatibility',
          paragraphs: [
            'MUHAYYA supports Arabic and English, with the appropriate reading direction for each language.',
            'The platform’s design also takes different screen sizes into account, supporting use on computers, tablets, and smartphones.',
          ],
        },
        {
          title: '8. Continuous Improvement',
          paragraphs: [
            'We treat accessibility as an ongoing process and strive to improve the platform experience by reviewing interfaces, testing usability features, and learning from user feedback.',
            'Some aspects of the experience may vary depending on the device, browser, or assistive technology used; we consider this as part of our improvement efforts.',
          ],
        },
        {
          title: '9. Feedback and Reporting Accessibility Barriers',
          paragraphs: [
            'User feedback helps make MUHAYYA more accessible and inclusive.',
            {
              before: 'If you encounter a barrier while using the platform, you can notify the MUHAYYA team through the ',
              label: 'Contact Us',
              to: '/contact',
              after: ' page. Please identify the page or feature where you experienced difficulty and describe the issue to help us understand and address it.',
            },
            'We aim to use this feedback to improve the digital experience and make it easier for everyone to access.',
          ],
        },
      ],
    },
  } satisfies Record<'ar' | 'en', AccessibilityCopy>,
} as const

export function ContactPage({ user, onSubmit }: { user: ContactUser; onSubmit: (data: FormData) => Promise<ContactResult> }) {
  const { i18n, t } = useTranslation()
  const [searchParams, setSearchParams] = useSearchParams()
  const ar = i18n.language === 'ar'
  const copy = contactCopy[ar ? 'ar' : 'en']
  const categoryParam = searchParams.get('category')
  const requestParam = searchParams.get('request')
  const [category, setCategory] = useState<ContactCategory>(
    () => contactCategories.find(item => item === categoryParam) ?? 'general',
  )
  const [privacyRequestType, setPrivacyRequestType] = useState<PrivacyRequestType | null>(
    () => privacyRequestTypes.find(item => item === requestParam) ?? null,
  )
  const activeCategory = category
  const [name, setName] = useState(user?.name || '')
  const [email, setEmail] = useState(user?.email || '')
  const [subject, setSubject] = useState(() => {
    const requestType = privacyRequestTypes.find(item => item === requestParam)
    return requestType ? t(`privacyManagement.requestSubjects.${requestType}`) : ''
  })
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<ContactResult | null>(null)
  const [attachmentName, setAttachmentName] = useState('')
  const [channels, setChannels] = useState<Record<string, string>>({})
  const [channelsFailed, setChannelsFailed] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    let active = true
    demoFetch('/api/public/contact')
      .then(response => {
        if (!response.ok) throw new Error('Contact configuration unavailable')
        return response.json()
      })
      .then(data => { if (active) setChannels(data) })
      .catch(() => { if (active) setChannelsFailed(true) })
    return () => { active = false }
  }, [])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setResult(null)
    const form = event.currentTarget
    const formData = new FormData(form)
    const subject = String(formData.get('subject') || '')
    const message = String(formData.get('message') || '')
    if (!name.trim() || !email.trim() || !subject.trim() || !message.trim()) {
      setError(copy.required)
      return
    }
    if (name.trim().length < 2) {
      setError(copy.nameValidation)
      return
    }
    const emailInput = form.elements.namedItem('sender_email')
    if (emailInput instanceof HTMLInputElement && !emailInput.checkValidity()) {
      setError(copy.validEmail)
      return
    }
    if (subject.trim().length < 3) {
      setError(copy.subjectValidation)
      return
    }
    if (message.trim().length < 10) {
      setError(copy.messageLength)
      return
    }
    const file = formData.get('attachment')
    if (file instanceof File && file.size > 5 * 1024 * 1024) {
      setError(copy.fileSize)
      return
    }
    setPending(true)
    try {
      const saved = await onSubmit(formData)
      setResult(saved)
      const messageInput = form.elements.namedItem('message')
      const attachmentInput = form.elements.namedItem('attachment')
      setSubject('')
      if (messageInput instanceof HTMLTextAreaElement) messageInput.value = ''
      if (attachmentInput instanceof HTMLInputElement) attachmentInput.value = ''
      setAttachmentName('')
    } catch {
      setError(copy.submitError)
    } finally {
      setPending(false)
    }
  }

  return <section className="contact-page" aria-labelledby="contact-heading"><p role="status">{ar ? "هذه نسخة استعراضية؛ لا تُرسل الرسائل إلى الفريق. لا تدخل بيانات حقيقية." : "Demo only: messages are not sent. Do not enter real information."}</p>
    <p className="public-section-label">{copy.title}</p>
    <h1 id="contact-heading">{copy.heading}</h1>
    <p className="contact-intro">{copy.description}</p>
    <div className="contact-layout">
      <form className="contact-form" ref={formRef} onSubmit={submit} aria-busy={pending} noValidate>
        <label>{copy.name}<input name="sender_name" autoComplete="name" value={name} onChange={event => setName(event.target.value)} minLength={2} maxLength={160} required/></label>
        <label>{copy.email}<input name="sender_email" type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} maxLength={255} required/></label>
        <label>{copy.category}<select name="category" value={activeCategory} onChange={event => {
          const nextCategory = event.target.value as ContactCategory
          setCategory(nextCategory)
          if ((categoryParam && nextCategory !== categoryParam) || (privacyRequestType && nextCategory !== 'privacy')) {
            const nextParams = new URLSearchParams(searchParams)
            nextParams.delete('category')
            nextParams.delete('request')
            setSearchParams(nextParams, { replace: true })
            setPrivacyRequestType(null)
          }
        }} required>{contactCategories.map(key => <option key={key} value={key}>{copy.categories[key]}</option>)}</select></label>
        {activeCategory === 'privacy' && privacyRequestType && <input type="hidden" name="request_type" value={privacyRequestType}/>}
        <label>{copy.subject}<input name="subject" minLength={3} maxLength={180} value={subject} onChange={event => setSubject(event.target.value)} required/></label>
        <label>{copy.message}<textarea name="message" rows={6} minLength={10} maxLength={5000} required/></label>
        {activeCategory === 'accessibility' && <fieldset className="contact-accessibility-context">
          <legend>{copy.accessibilityDetails}</legend>
          <label>{copy.affectedPage}<input name="affected_page" maxLength={255}/></label>
          <label>{copy.browser}<input name="browser" maxLength={120}/></label>
          <label>{copy.device}<input name="device" maxLength={120}/></label>
          <label>{copy.assistiveTechnology}<input name="assistive_technology" maxLength={160}/></label>
        </fieldset>}
        <label className="contact-attachment">{copy.attachment}
          <input name="attachment" type="file" accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf" onChange={event => setAttachmentName(event.target.files?.[0]?.name || '')}/>
          <span className="contact-hint">{attachmentName || copy.attachmentHint}</span>
        </label>
        {error && <p className="contact-error" role="alert">{error}</p>}
        {result && <div className="contact-success" role="status" aria-live="polite">
          <strong>{activeCategory === 'privacy' ? t('privacyManagement.confirmation') : copy.confirmation}</strong>
          <span>{copy.reference}: <bdi>{result.reference}</bdi></span>
        </div>}
        <button className="public-primary contact-submit" type="submit" disabled={pending}><Send size={17}/>{pending ? copy.sending : copy.send}</button>
      </form>
      {(channels.project_email || channels.support_email || channels.website || channels.institutional_contact || channelsFailed) && <aside className="contact-channels" aria-label={copy.channels}>
        <h2>{copy.channels}</h2>
        {channels.project_email && <p><a href={`mailto:${channels.project_email}`}>{channels.project_email}</a></p>}
        {channels.support_email && channels.support_email !== channels.project_email && <p><a href={`mailto:${channels.support_email}`}>{channels.support_email}</a></p>}
        {channels.website && /^https?:\/\//i.test(channels.website) && <p><a href={channels.website} rel="noreferrer">{channels.website}</a></p>}
        {channels.institutional_contact && <p>{channels.institutional_contact}</p>}
        {channelsFailed && <p>{copy.channelLoadError}</p>}
      </aside>}
    </div>
  </section>
}

export function TeamSection() {
  const { i18n, t } = useTranslation()
  const location = useLocation()
  const teamSectionRef = useRef<HTMLElement>(null)
  const ar = i18n.language === 'ar'
  const members = [...projectTeam].sort((a, b) => a.order - b.order)
  useEffect(() => {
    const section = teamSectionRef.current
    if (location.hash !== '#team' || !section) return
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      || document.documentElement.classList.contains('a11y-reduced-motion')
    const frame = requestAnimationFrame(() => {
      section.focus({ preventScroll: true })
      section.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'instant', block: 'start' })
    })
    return () => cancelAnimationFrame(frame)
  }, [location.hash, location.key])
  return <section ref={teamSectionRef} id="team" tabIndex={-1} className="public-team" aria-labelledby="team-heading">
    <p className="public-section-label">{t('public.teamLabel')}</p>
    <h2 id="team-heading">{ar ? 'بأيادٍ سعوديّة، وبرؤية إنسانيّة.' : 'Built by Saudi Hands, Driven by a Human Vision.'}</h2>
    <p className="public-team-intro">{ar
      ? 'طُوّر مُهَيَّأ كمشروع تخرّج لطالبات علم البيانات بجامعة أم القرى، انطلاقًا من إيماننا بدور التقنية في بناء بيئة أكثر إتاحةً وشمولًا، وتحويل المعرفة إلى أثرٍ ملموس يخدم الإنسان.'
      : 'MUHAYYA was developed as a graduation project by Data Science students at Umm Al-Qura University, driven by our belief in the role of technology in creating a more accessible and inclusive environment and transforming knowledge into meaningful human impact.'}</p>
    <ul className="public-team-list">
      {members.map(member => <li key={member.order}>
        <h3 dir="auto">{ar ? member.arabicName : member.approvedEnglishName || member.arabicName}</h3>
        <p>{member.specialization[ar ? 'ar' : 'en']}</p>
        {member.profileUrl && <a href={member.profileUrl} rel="noreferrer">{ar ? 'الملف المهني' : 'Professional profile'}</a>}
        <div className="public-team-contacts">
          {member.email
            ? <a
              className="public-team-contact"
              href={`mailto:${member.email}`}
              aria-label={t('public.teamEmailLabel', { name: member.arabicName })}
              title={t('public.teamEmailLabel', { name: member.arabicName })}
            ><Mail size={20} aria-hidden="true"/></a>
            : <span className="public-team-contact" aria-hidden="true"><Mail size={20}/></span>}
          {member.linkedin
            ? <a
              className="public-team-contact"
              href={member.linkedin}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t('public.teamLinkedInLabel', { name: member.arabicName })}
              title={t('public.teamLinkedInLabel', { name: member.arabicName })}
            ><LinkedInMark/></a>
            : <span className="public-team-contact" aria-hidden="true"><LinkedInMark/></span>}
        </div>
      </li>)}
    </ul>
    <div className="public-supervision">
      <p>{ar ? 'بإشراف' : 'Academic Supervision'}</p>
      <h3 dir="auto">{ar ? academicSupervision.arabicName : academicSupervision.approvedEnglishName || academicSupervision.arabicName}</h3>
      <span>{academicSupervision.institution[ar ? 'ar' : 'en']}</span>
    </div>
  </section>
}

export function HelpCenter() {
  const { i18n, t } = useTranslation()
  const ar = i18n.language === 'ar'
  const [query, setQuery] = useState('')
  const [openArticle, setOpenArticle] = useState<string | null>(null)
  const [selected, setSelected] = useState<string>('gettingStarted')
  const copy = ar ? {
    title: 'كيف نساعدك؟',
    description: 'كلّ ما تحتاج إلى معرفته أثناء رحلتك مع مُهَيَّأ.',
    search: 'ابحث عن سؤال أو موضوع…',
    noResults: 'لم نعثر على نتائج مطابقة. جرّب كلمات أخرى أو تواصل معنا مباشرةً.',
    contact: 'تواصل معنا',
    clear: 'مسح البحث',
    direct: 'تفضّل التواصل معنا مباشرةً؟', directText: 'يسعد فريقنا مساعدتك والإجابة عن استفساراتك.',
    browse: 'تصفّح حسب الموضوع', quick: 'أسئلة قد تهمّك',
    final: 'لم تجد إجابة عن استفسارك؟', finalText: 'نحن هنا لمساعدتك في كل خطوة من رحلتك مع مُهَيَّأ.',
    results: 'نتائج البحث',
  } : {
    title: 'How Can We Help?',
    description: 'Everything you need to know throughout your journey with MUHAYYA.',
    search: 'Search for a question or topic…',
    noResults: 'No matching results found. Try different keywords or contact us directly.',
    contact: 'Contact Us',
    clear: 'Clear search',
    direct: 'Prefer to Contact Us Directly?', directText: 'Our team is happy to help and answer your questions.',
    browse: 'Browse by Topic', quick: 'Quick Answers',
    final: 'Couldn’t Find an Answer?', finalText: 'We’re here to help you at every step of your journey with MUHAYYA.',
    results: 'Search Results',
  }
  const categoryOf = (category: string) => category === 'reports' || category === 'improvements' ? 'results' : category
  const icons = [Compass, Building2, ClipboardCheck, Camera, Ruler, FileText, UserRound, Accessibility]
  const normalize = (value: string) => value.normalize('NFKD').replace(/\p{M}/gu, '').replace(/[أإآ]/g, 'ا').toLocaleLowerCase()
  const filtered = useMemo(() => {
    const term = normalize(query.trim())
    return helpArticles.filter(article => {
      const category = helpCategories.find(item => item.id === categoryOf(article.category))
      const searchable = normalize([
        article.ar, article.en, article.answerAr, article.answerEn,
        category?.ar || '', category?.en || '',
      ].join(' '))
      return !term || searchable.includes(term)
    })
  }, [query])
  const activeCategory = helpCategories.find(category => category.id === selected)!
  const categoryArticles = helpArticles.filter(article => categoryOf(article.category) === selected)
  const quickArticles = helpArticles.filter(article => ['start', 'photos', 'statuses', 'report', 'certification'].includes(article.id) && categoryOf(article.category) !== selected)
  const articles = (items: readonly typeof helpArticles[number][], prefix: string, showCategory = false) => <div className="help-articles">{items.map(article => {
    const key = `${prefix}-${article.id}`
    const expanded = openArticle === key
    const category = helpCategories.find(item => item.id === categoryOf(article.category))
    return <article className="help-article" key={article.id}>
      <h3><button id={`help-question-${key}`} type="button" aria-expanded={expanded} aria-controls={`help-answer-${key}`} onClick={() => setOpenArticle(expanded ? null : key)}>
        <span className="help-question-text">{showCategory && <small>{category?.[ar ? 'ar' : 'en']}</small>}{article[ar ? 'ar' : 'en']}</span><span className="help-indicator" aria-hidden="true">{expanded ? '−' : '+'}</span>
      </button></h3>
      <div id={`help-answer-${key}`} role="region" aria-labelledby={`help-question-${key}`} hidden={!expanded}><p>{article[ar ? 'answerAr' : 'answerEn']}</p></div>
    </article>
  })}</div>
  return <section className="help-page" aria-labelledby="help-heading">
    <h1 id="help-heading">{copy.title}</h1>
    <p className="help-intro">{copy.description}</p>
    <div className="help-search">
      <Search size={19} aria-hidden="true"/>
      <label className="visually-hidden" htmlFor="help-search-input">{copy.search}</label>
      <input id="help-search-input" type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder={copy.search}/>
      {query && <button type="button" className="text-btn" onClick={() => setQuery('')}>{copy.clear}</button>}
    </div>
    <div className="help-contact"><MessageCircle size={24} aria-hidden="true"/><div><h2>{copy.direct}</h2><p>{copy.directText}</p></div><NavLink className="secondary" to="/contact">{copy.contact}</NavLink></div>
    {query.trim() ? <section className="help-category" aria-live="polite"><h2>{copy.results}</h2>{filtered.length ? articles(filtered, 'search', true) : <div className="help-empty"><p>{copy.noResults}</p><NavLink className="text-btn" to="/contact">{copy.contact}</NavLink></div>}</section> : <>
      <section className="help-category"><h2>{copy.browse}</h2><div className="help-topic-grid">{helpCategories.map((category, index) => {
        const Icon = icons[index]
        const count = helpArticles.filter(article => categoryOf(article.category) === category.id).length
        return <button type="button" key={category.id} className="help-topic" aria-pressed={selected === category.id} onClick={() => {setSelected(category.id); setOpenArticle(null)}}><span className="help-topic-icon"><Icon size={22} aria-hidden="true"/></span><strong>{category[ar ? 'ar' : 'en']}</strong><small>{t('help.questionCount', { count })}</small></button>
      })}</div></section>
      <section className="help-category" aria-live="polite"><h2>{activeCategory[ar ? 'ar' : 'en']}</h2>{articles(categoryArticles, 'category')}</section>
      {quickArticles.length > 0 && <section className="help-category"><h2>{copy.quick}</h2>{articles(quickArticles, 'quick')}</section>}
    </>}
    <div className="help-contact help-contact-final"><MessageCircle size={24} aria-hidden="true"/><div><h2>{copy.final}</h2><p>{copy.finalText}</p></div><NavLink className="primary" to="/contact">{copy.contact}</NavLink></div>
  </section>
}

export function LegalPage({ page }: { page: keyof typeof legalContent | 'privacy' | 'terms' }) {
  const { i18n } = useTranslation()
  const location = useLocation()
  const navigate = useNavigate()
  const ar = i18n.language === 'ar'
  const privacyContent: PrivacyCopy | null = page === 'privacy'
    ? ar ? arabicTranslations.privacy as PrivacyCopy : englishTranslations.privacy as PrivacyCopy
    : null
  const termsCopy = page === 'terms' ? termsContent[ar ? 'ar' : 'en'] : null
  const accessibilityCopy = page === 'accessibility' ? legalContent.accessibility[ar ? 'ar' : 'en'] : null
  const contentTitle = privacyContent?.title ?? termsCopy?.title ?? accessibilityCopy!.title
  const contentSections: (PrivacySection | TermsSection)[] = privacyContent?.sections ?? termsCopy?.sections ?? accessibilityCopy!.sections
  const sectionNavigation = Boolean(privacyContent || termsCopy || accessibilityCopy)
  const sectionPrefix = termsCopy ? 'terms-section' : accessibilityCopy ? 'accessibility-section' : 'privacy-section'
  const contentsTitle = privacyContent?.contentsTitle ?? termsCopy?.contentsTitle ?? accessibilityCopy?.contentsTitle
  const tocNavId = accessibilityCopy ? 'accessibility-toc-nav' : 'privacy-toc-nav'
  const [activeLegalSectionState, setActiveLegalSectionState] = useState(() => {
    const match = location.hash.match(/^#(?:privacy|terms|accessibility)-section-(\d+)$/)
    return { page, index: match ? Number(match[1]) - 1 : 0 }
  })
  const activeLegalSection = activeLegalSectionState.page === page ? activeLegalSectionState.index : 0
  const setActiveLegalSection = (index: number) => setActiveLegalSectionState({ page, index })
  const [mobileTocState, setMobileTocState] = useState({ page, open: false })
  const mobileTocOpen = mobileTocState.page === page && mobileTocState.open
  useEffect(() => {
    if (!sectionNavigation) return
    const sectionClass = page === 'terms'
      ? 'terms-policy-section'
      : page === 'accessibility' ? 'accessibility-policy-section' : 'privacy-policy-section'
    const sections = Array.from(document.querySelectorAll<HTMLElement>(`.${sectionClass}`))
    if (!sections.length) return
    let frame = 0
    const updateActiveSection = () => {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        const readingLine = window.innerHeight * 0.2
        let currentIndex = 0
        sections.forEach(section => {
          if (section.getBoundingClientRect().top <= readingLine) {
            currentIndex = Number(section.dataset.sectionIndex)
          }
        })
        setActiveLegalSectionState(current => current.page === page && current.index === currentIndex
          ? current
          : { page, index: currentIndex })
      })
    }
    window.addEventListener('scroll', updateActiveSection, { passive: true })
    window.addEventListener('scrollend', updateActiveSection)
    window.addEventListener('resize', updateActiveSection)
    updateActiveSection()
    return () => {
      window.removeEventListener('scroll', updateActiveSection)
      window.removeEventListener('scrollend', updateActiveSection)
      window.removeEventListener('resize', updateActiveSection)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [page, sectionNavigation])

  useLayoutEffect(() => {
    const hash = location.hash
    if (!sectionNavigation || !hash) return
    const section = document.getElementById(hash.slice(1))
    const sectionClass = page === 'terms'
      ? 'terms-policy-section'
      : page === 'accessibility' ? 'accessibility-policy-section' : 'privacy-policy-section'
    if (!section?.classList.contains(sectionClass)) return
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      || document.documentElement.classList.contains('a11y-reduced-motion')
    section.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' })
    section.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true })
  }, [page, location.hash, sectionNavigation])

  const selectLegalSection = (event: MouseEvent<HTMLAnchorElement>, index: number) => {
    event.preventDefault()
    const hash = `#${sectionPrefix}-${index + 1}`
    setActiveLegalSection(index)
    setMobileTocState({ page, open: false })
    if (location.hash !== hash) {
      navigate(`${location.pathname}${hash}`)
      return
    }
    const section = document.getElementById(hash.slice(1))
    if (!section) return
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      || document.documentElement.classList.contains('a11y-reduced-motion')
    section.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' })
    section.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true })
  }

  const sections = <div className={`legal-sections${sectionNavigation ? ' privacy-sections' : ''}`}>{contentSections.map((section, index) => <Fragment key={section.title}>
  <section
    id={sectionNavigation ? `${sectionPrefix}-${index + 1}` : undefined}
    className={privacyContent
      ? `privacy-policy-section${section.regulatorySection ? ' privacy-regulatory-references' : ''}`
      : termsCopy ? 'terms-policy-section' : accessibilityCopy ? 'accessibility-policy-section' : undefined}
    data-section-index={sectionNavigation ? index : undefined}
    aria-labelledby={sectionNavigation ? `${sectionPrefix}-heading-${index + 1}` : undefined}
  >
    <h2 id={sectionNavigation ? `${sectionPrefix}-heading-${index + 1}` : undefined} tabIndex={sectionNavigation ? -1 : undefined}>{section.title}</h2>
    {section.paragraphs?.map((paragraph, paragraphIndex) => <p key={`paragraph-${paragraphIndex}`}>
      {typeof paragraph === 'string' ? paragraph : <>{paragraph.before}<NavLink className={accessibilityCopy ? 'accessibility-inline-link' : 'terms-inline-link'} to={paragraph.to}>{paragraph.label}</NavLink>{paragraph.after}</>}
    </p>)}
    {section.items && <ul className={termsCopy ? 'terms-list' : accessibilityCopy ? 'accessibility-list' : 'privacy-policy-list'}>{section.items.map((item, itemIndex) => <li key={`item-${itemIndex}`}>
      {item.label && (section.regulatorySection && privacyContent
        ? <a
          className="privacy-regulatory-document"
          href={itemIndex === 0 ? SDAIA_PERSONAL_DATA_LAW_URL : SDAIA_REGULATIONS_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${item.label}. ${privacyContent.externalNewTab}`}
        >{item.label}<ExternalLink size={14} aria-hidden="true"/></a>
        : <strong>{item.label} </strong>)}
      {section.regulatorySection ? <p className="privacy-regulatory-description">{item.text}</p> : item.text}
    </li>)}</ul>}
    {section.subsections?.map((subsection, subsectionIndex) => <div className="privacy-policy-subsection" key={subsection.title}>
      <h3>{subsection.title}</h3>
      {subsection.paragraphs.map((paragraph, paragraphIndex) => <p key={`subsection-${subsectionIndex}-paragraph-${paragraphIndex}`}>{paragraph}</p>)}
    </div>)}
    {section.additionalParagraphs?.map((paragraph, paragraphIndex) => <p key={`additional-${paragraphIndex}`}>{paragraph}</p>)}
    {privacyContent && index === 12 && <NavLink className="legal-contact-link privacy-contact-link" to="/contact?category=privacy">{privacyContent.contactLink}</NavLink>}
    {section.regulatorySection && privacyContent && <p className="privacy-regulatory-conclusion">
      {privacyContent.authorityIntro}
      <a href={SDAIA_WEBSITE_URL} target="_blank" rel="noopener noreferrer" aria-label={`${privacyContent.authorityLink}. ${privacyContent.externalNewTab}`}>
        {privacyContent.authorityLink}<ExternalLink size={14} aria-hidden="true"/>
      </a>.
    </p>}
  </section>
  
  </Fragment>)}</div>

  return <article className={`legal-page${privacyContent ? ' privacy-page' : ''}${termsCopy ? ' terms-page' : ''}${accessibilityCopy ? ' accessibility-page' : ''}`} aria-labelledby="legal-heading">
    {!privacyContent && !termsCopy && !accessibilityCopy && <p className="public-section-label">{contentTitle}</p>}
    <h1 id="legal-heading">{contentTitle}</h1>
    {(privacyContent || termsCopy || accessibilityCopy) && <p className="privacy-subtitle">{privacyContent?.subtitle ?? termsCopy?.subtitle ?? accessibilityCopy?.subtitle}</p>}
    {(privacyContent || termsCopy) && <p className="legal-intro" role="note">{ar ? "في النسخة الاستعراضية، تُحفظ البيانات في متصفحك فقط؛ لا تُرسل الطلبات إلى الفريق. استخدم بيانات وهمية، ويمكن حذفها بإعادة الضبط. لا يوجد تسجيل دخول حقيقي أو تحليل آلي." : "In this demo, records stay in your browser; requests are not sent to the team. Use fictional data and reset to delete it. No real authentication or automated analysis is provided."}</p>}
    {privacyContent ? <>
      <p className="legal-intro">{privacyContent.introOpening}</p>
      <p className="legal-intro">{privacyContent.introLegalBasis}</p>
      <section className="privacy-reference" aria-labelledby="privacy-reference-heading">
        <h2 id="privacy-reference-heading" className="privacy-reference-heading">{privacyContent.referencesTitle}</h2>
        <div className="privacy-reference-links">
          <a href={SDAIA_PERSONAL_DATA_LAW_URL} target="_blank" rel="noopener noreferrer" aria-label={`${privacyContent.personalDataLawLink}. ${privacyContent.externalNewTab}`}>
            <FileText size={16} aria-hidden="true"/>{privacyContent.personalDataLawLink}
          </a>
          <a href={SDAIA_REGULATIONS_URL} target="_blank" rel="noopener noreferrer" aria-label={`${privacyContent.implementingRegulationsLink}. ${privacyContent.externalNewTab}`}>
            <FileText size={16} aria-hidden="true"/>{privacyContent.implementingRegulationsLink}
          </a>
        </div>
      </section>
    </> : termsCopy
      ? <p className="legal-intro terms-intro">{termsCopy.intro}</p>
      : accessibilityCopy ? <>
        <p className="legal-intro accessibility-intro">{accessibilityCopy.intro}</p>
        <section className="privacy-reference accessibility-reference" aria-labelledby="accessibility-reference-heading">
          <h2 id="accessibility-reference-heading" className="privacy-reference-heading">{accessibilityCopy.referenceTitle}</h2>
          <div className="privacy-reference-links">
            <a href={WCAG22_URL} target="_blank" rel="noopener noreferrer" aria-label={`${accessibilityCopy.referenceLink}. ${accessibilityCopy.externalNewTab}`}>
              <FileText size={16} aria-hidden="true"/>{accessibilityCopy.referenceLink}
            </a>
            <p className="accessibility-reference-target">{accessibilityCopy.referenceTarget}</p>
          </div>
        </section>
      </> : null}
    {privacyContent && <p className="privacy-last-updated"><strong>{privacyContent.updatedLabel}</strong> {privacyContent.lastUpdated}</p>}
    {termsCopy && <p className="privacy-last-updated"><strong>{termsCopy.updatedLabel}</strong> {termsCopy.lastUpdated}</p>}
    {accessibilityCopy && <p className="privacy-last-updated"><strong>{accessibilityCopy.updatedLabel}</strong> {accessibilityCopy.lastUpdated}</p>}
    
    {sectionNavigation
      ? <>
        <div className="privacy-intro-divider" aria-hidden="true"/>
        <div className="privacy-layout">
          <aside className={`privacy-toc${mobileTocOpen ? ' privacy-toc-expanded' : ''}`}>
            <button
              className="privacy-toc-toggle"
              type="button"
              aria-expanded={mobileTocOpen}
              aria-controls={tocNavId}
              onClick={() => setMobileTocState(current => ({ page, open: !(current.page === page && current.open) }))}
            >
              <span>{contentsTitle}</span>
              <ChevronDown size={18} aria-hidden="true"/>
            </button>
            <nav id={tocNavId} className="privacy-toc-nav" aria-label={contentsTitle}>
              <h2 id={`${sectionPrefix}-toc-heading`}>{contentsTitle}</h2>
              <ol>{contentSections.map(({ title }, index) => <li key={title}>
                <a
                  href={`#${sectionPrefix}-${index + 1}`}
                  aria-current={activeLegalSection === index ? 'location' : undefined}
                  onClick={event => selectLegalSection(event, index)}
                >{title}</a>
              </li>)}</ol>
            </nav>
          </aside>
          {sections}
        </div>
      </>
      : sections}
    {accessibilityCopy && <section className="accessibility-feedback" aria-labelledby="accessibility-feedback-heading">
      <Accessibility size={32} aria-hidden="true"/>
      <h2 id="accessibility-feedback-heading">{accessibilityCopy.feedbackHeading}</h2>
      <p>{accessibilityCopy.feedbackDescription}</p>
      <NavLink className="public-primary" to="/contact?category=accessibility">{accessibilityCopy.feedbackAction}</NavLink>
    </section>}
    {accessibilityCopy && <blockquote className="accessibility-mission">
    <Accessibility size={24} strokeWidth={1.8} aria-hidden="true" focusable="false"/>
    <p>{accessibilityCopy.missionStatement}</p>
    <span aria-hidden="true"/>
  </blockquote>}
  </article>
}
