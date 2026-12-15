import type { PlatformKey, PlatformLinks } from '../types';

export interface PlatformMeta {
  key: PlatformKey;
  label: string;
  subtitle: string;
  placeholder: string;
  linkPlaceholder: string;
  badgeBg: string;
  badgeText: string;
  borderAccent: string;
  topBarClass: string;
  buttonClass: string;
  linkClass: string;
}

export const PLATFORMS: PlatformMeta[] = [
  {
    key: 'instagram',
    label: 'إنستجرام',
    subtitle: 'كابشن جذاب + هاشتاجات',
    placeholder: 'اكتب هنا محتوى إنستجرام كما تريد أن يظهر وينسخ (عربي، إنجليزي، هاشتاجات، إيموجي)...',
    linkPlaceholder: 'https://www.instagram.com/your_page',
    badgeBg: 'bg-pink-50',
    badgeText: 'text-pink-700',
    borderAccent: 'border-pink-200',
    topBarClass: 'bg-gradient-to-l from-pink-500 via-rose-500 to-purple-600',
    buttonClass: 'bg-gradient-to-l from-pink-600 to-purple-600 hover:from-pink-700 hover:to-purple-700 text-white',
    linkClass: 'text-pink-700 bg-pink-50 hover:bg-pink-100 border-pink-200',
  },
  {
    key: 'facebook',
    label: 'فيسبوك',
    subtitle: 'وصف تفصيلي + دعوة للطلب',
    placeholder: 'اكتب هنا محتوى فيسبوك بالكامل دون أي قيود على عدد الحروف أو السطور...',
    linkPlaceholder: 'https://www.facebook.com/your_page',
    badgeBg: 'bg-blue-50',
    badgeText: 'text-blue-700',
    borderAccent: 'border-blue-200',
    topBarClass: 'bg-gradient-to-l from-blue-600 to-indigo-600',
    buttonClass: 'bg-blue-600 hover:bg-blue-700 text-white',
    linkClass: 'text-blue-700 bg-blue-50 hover:bg-blue-100 border-blue-200',
  },
  {
    key: 'telegram',
    label: 'تلجرام',
    subtitle: 'رسالة قناة مختصرة ومرتبة',
    placeholder: 'اكتب هنا محتوى قناة التلجرام بالترتيب الذي تريده...',
    linkPlaceholder: 'https://t.me/your_channel',
    badgeBg: 'bg-sky-50',
    badgeText: 'text-sky-700',
    borderAccent: 'border-sky-200',
    topBarClass: 'bg-gradient-to-l from-sky-500 to-cyan-600',
    buttonClass: 'bg-sky-500 hover:bg-sky-600 text-white',
    linkClass: 'text-sky-700 bg-sky-50 hover:bg-sky-100 border-sky-200',
  },
  {
    key: 'whatsapp',
    label: 'واتساب',
    subtitle: 'نص صفحة / كتالوج / جروب',
    placeholder: 'اكتب هنا محتوى رسالة الواتساب بالتنسيق المطلوب...',
    linkPlaceholder: 'https://wa.me/201000000000',
    badgeBg: 'bg-emerald-50',
    badgeText: 'text-emerald-700',
    borderAccent: 'border-emerald-200',
    topBarClass: 'bg-gradient-to-l from-emerald-500 to-teal-600',
    buttonClass: 'bg-emerald-600 hover:bg-emerald-700 text-white',
    linkClass: 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border-emerald-200',
  },
];

export const EMPTY_CONTENT = {
  instagram: '',
  facebook: '',
  telegram: '',
  whatsapp: '',
};

export const EMPTY_PUBLISHED = {
  instagram: false,
  facebook: false,
  telegram: false,
  whatsapp: false,
};

export const EMPTY_PLATFORM_LINKS: PlatformLinks = {
  instagram: '',
  facebook: '',
  telegram: '',
  whatsapp: '',
};
