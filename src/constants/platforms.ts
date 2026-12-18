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
    key: 'social_store',
    label: 'سوشيال + المتجر',
    shortLabel: 'سوشيال + المتجر',
    description: 'الافتراضي — يُجهّز للنشر على فيسبوك وإنستجرام وللإضافة على متجر Kazzameza',
    badgeClass: 'bg-white/92 text-zinc-900 border border-stone-200/80',
    activeTabClass: 'bg-[#18181B] text-white shadow-2xs',
    cardBorderClass: 'border-zinc-900 bg-stone-50/90 text-zinc-900',
  },
  {
    key: 'social',
    label: 'سوشيال فقط',
    shortLabel: 'سوشيال فقط',
    description: 'حالة خاصة — يُنشر على فيسبوك وإنستجرام فقط بدون صفحة في المتجر',
    badgeClass: 'bg-white/92 text-stone-700 border border-stone-200/80',
    activeTabClass: 'bg-[#18181B] text-white shadow-2xs',
    cardBorderClass: 'border-zinc-900 bg-stone-50/90 text-zinc-900',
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
    key: 'facebook',
    label: 'فيسبوك',
    subtitle: 'وصف المنتج ودعوة للطلب',
    placeholder: 'اكتب هنا نص المنشور لفيسبوك (وإنستجرام)...',
    linkPlaceholder: 'https://www.facebook.com/your_page',
    badgeBg: 'bg-stone-100',
    badgeText: 'text-stone-700',
    borderAccent: 'border-stone-200/80',
    softSurfaceClass: 'bg-stone-50/70',
    iconBgClass: 'bg-zinc-900 text-white',
    topBarClass: 'bg-[#18181B]',
    buttonClass: 'bg-[#18181B] hover:bg-zinc-800 text-white shadow-2xs',
    linkClass: 'text-stone-700 bg-stone-100/80 hover:bg-stone-200/70 border-stone-200/80',
  },
  {
    key: 'instagram',
    label: 'إنستجرام',
    subtitle: 'كابشن إنستجرام والهاشتاجات',
    placeholder: 'اكتب هنا نص إنستجرام المخصص (اختياري)...',
    linkPlaceholder: 'https://www.instagram.com/your_page',
    badgeBg: 'bg-stone-100',
    badgeText: 'text-stone-700',
    borderAccent: 'border-stone-200/80',
    softSurfaceClass: 'bg-stone-50/70',
    iconBgClass: 'bg-zinc-900 text-white',
    topBarClass: 'bg-[#18181B]',
    buttonClass: 'bg-[#18181B] hover:bg-zinc-800 text-white shadow-2xs',
    linkClass: 'text-stone-700 bg-stone-100/80 hover:bg-stone-200/70 border-stone-200/80',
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
