import type { PlatformKey, PlatformLinks, PublishTarget } from '../types';

export interface PublishTargetMeta {
  key: PublishTarget;
  label: string;
  shortLabel: string;
  description: string;
  badgeClass: string;
  activeTabClass: string;
  cardBorderClass: string;
}

export const PUBLISH_TARGETS: PublishTargetMeta[] = [
  {
    key: 'social',
    label: 'سوشيال فقط',
    shortLabel: 'سوشيال فقط',
    description: 'يُنشر على فيسبوك وإنستجرام فقط',
    badgeClass: 'bg-sky-600/90 text-white',
    activeTabClass: 'bg-sky-600 text-white shadow-xs',
    cardBorderClass: 'border-sky-300 bg-sky-50/80 text-sky-900',
  },
  {
    key: 'social_store',
    label: 'سوشيال + المتجر',
    shortLabel: 'سوشيال + المتجر',
    description: 'يُنشر على فيسبوك وإنستجرام ويُضاف على المتجر',
    badgeClass: 'bg-violet-600/95 text-white',
    activeTabClass: 'bg-violet-600 text-white shadow-xs',
    cardBorderClass: 'border-violet-300 bg-violet-50/80 text-violet-900',
  },
  {
    key: 'store',
    label: 'المتجر فقط',
    shortLabel: 'المتجر فقط',
    description: 'يُضاف على المتجر الإلكتروني فقط',
    badgeClass: 'bg-teal-600/95 text-white',
    activeTabClass: 'bg-teal-600 text-white shadow-xs',
    cardBorderClass: 'border-teal-300 bg-teal-50/80 text-teal-900',
  },
];

export function getPublishTargetMeta(target: PublishTarget): PublishTargetMeta {
  return PUBLISH_TARGETS.find((item) => item.key === target) ?? PUBLISH_TARGETS[0];
}

export function computeIsPublished(
  target: PublishTarget,
  socialPublished: boolean,
  storePublished: boolean,
): boolean {
  if (target === 'social_store') return socialPublished && storePublished;
  if (target === 'store') return storePublished;
  return socialPublished;
}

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
    badgeBg: 'bg-rose-50',
    badgeText: 'text-rose-600',
    borderAccent: 'border-rose-200/80',
    softSurfaceClass: 'bg-gradient-to-l from-rose-50/90 via-pink-50/45 to-white',
    iconBgClass: 'bg-gradient-to-br from-pink-500 via-rose-500 to-purple-600 text-white',
    topBarClass: 'bg-gradient-to-l from-pink-500 via-rose-500 to-purple-600',
    buttonClass: 'bg-gradient-to-l from-rose-600 to-purple-600 hover:from-rose-700 hover:to-purple-700 text-white shadow-xs',
    linkClass: 'text-rose-700 bg-rose-50/90 hover:bg-rose-100 border-rose-200/80',
  },
  {
    key: 'facebook',
    label: 'فيسبوك',
    subtitle: 'وصف تفصيلي + دعوة للطلب',
    placeholder: 'اكتب هنا محتوى فيسبوك بالكامل دون أي قيود على عدد الحروف أو السطور...',
    linkPlaceholder: 'https://www.facebook.com/your_page',
    badgeBg: 'bg-blue-50',
    badgeText: 'text-blue-600',
    borderAccent: 'border-blue-200/80',
    softSurfaceClass: 'bg-gradient-to-l from-blue-50/90 via-indigo-50/45 to-white',
    iconBgClass: 'bg-blue-600 text-white',
    topBarClass: 'bg-gradient-to-l from-blue-600 to-indigo-600',
    buttonClass: 'bg-blue-600 hover:bg-blue-700 text-white shadow-xs',
    linkClass: 'text-blue-700 bg-blue-50/90 hover:bg-blue-100 border-blue-200/80',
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
