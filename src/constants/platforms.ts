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
  softSurfaceClass: string;
  iconBgClass: string;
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
    badgeBg: 'bg-rose-50 dark:bg-rose-950/50',
    badgeText: 'text-rose-600 dark:text-rose-400',
    borderAccent: 'border-rose-200/70 dark:border-rose-900/60',
    softSurfaceClass: 'bg-gradient-to-l from-rose-50/80 via-pink-50/40 to-white dark:from-rose-950/35 dark:via-[#171a21] dark:to-[#171a21]',
    iconBgClass: 'bg-gradient-to-br from-pink-500 via-rose-500 to-purple-600 text-white',
    topBarClass: 'bg-gradient-to-l from-pink-500 via-rose-500 to-purple-600',
    buttonClass: 'bg-gradient-to-l from-rose-600 to-purple-600 hover:from-rose-700 hover:to-purple-700 text-white shadow-xs',
    linkClass: 'text-rose-700 dark:text-rose-300 bg-rose-50/90 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-950/70 border-rose-200/80 dark:border-rose-900/60',
  },
  {
    key: 'facebook',
    label: 'فيسبوك',
    subtitle: 'وصف تفصيلي + دعوة للطلب',
    placeholder: 'اكتب هنا محتوى فيسبوك بالكامل دون أي قيود على عدد الحروف أو السطور...',
    linkPlaceholder: 'https://www.facebook.com/your_page',
    badgeBg: 'bg-blue-50 dark:bg-blue-950/50',
    badgeText: 'text-blue-600 dark:text-blue-400',
    borderAccent: 'border-blue-200/70 dark:border-blue-900/60',
    softSurfaceClass: 'bg-gradient-to-l from-blue-50/80 via-indigo-50/40 to-white dark:from-blue-950/35 dark:via-[#171a21] dark:to-[#171a21]',
    iconBgClass: 'bg-blue-600 text-white',
    topBarClass: 'bg-gradient-to-l from-blue-600 to-indigo-600',
    buttonClass: 'bg-blue-600 hover:bg-blue-700 text-white shadow-xs',
    linkClass: 'text-blue-700 dark:text-blue-300 bg-blue-50/90 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-950/70 border-blue-200/80 dark:border-blue-900/60',
  },
];

export const EMPTY_CONTENT = {
  instagram: '',
  facebook: '',
};

export const EMPTY_PLATFORM_LINKS: PlatformLinks = {
  instagram: '',
  facebook: '',
};
