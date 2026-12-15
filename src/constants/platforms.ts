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
];

export const EMPTY_CONTENT = {
  instagram: '',
  facebook: '',
};

export const EMPTY_PUBLISHED = {
  instagram: false,
  facebook: false,
};

export const EMPTY_PLATFORM_LINKS: PlatformLinks = {
  instagram: '',
  facebook: '',
};
