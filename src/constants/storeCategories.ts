export interface StoreCategory {
  handle: string;
  label: string;
  shortLabel: string;
  hint: string;
  skuPrefix: string;
}

export const STORE_CATEGORIES: StoreCategory[] = [
  {
    handle: 'atsam-halal',
    label: 'أطقم الحلل',
    shortLabel: 'أطقم الحلل',
    hint: 'حلل جرانيت، تيتانيوم، استانلس، سيراميك، حلة ضغط، لبّانة، كسرولة',
    skuPrefix: 'POT',
  },
  {
    handle: 'tasat-qalayat',
    label: 'الطاسات والقلايات والجريلات',
    shortLabel: 'طاسات وقلايات',
    hint: 'طاسات، قلايات، جريل، ووك، طاسة كريب، شواية',
    skuPrefix: 'PAN',
  },
  {
    handle: 'sawani-furn',
    label: 'الصواني والطواجن وأدوات الفرن',
    shortLabel: 'صواني وطواجن',
    hint: 'صواني فرن، طواجن جرانيت وبايركس وفخار، قوالب كيك وخبز',
    skuPrefix: 'OVN',
  },
  {
    handle: 'taqdim',
    label: 'أطقم السفرة والتقديم',
    shortLabel: 'السفرة والتقديم',
    hint: 'أطقم عشاء، بورسلين، أركوبال، صواني تقديم، سرفيس، شيالات، بولات، أطباق',
    skuPrefix: 'SRV',
  },
  {
    handle: 'kobayat',
    label: 'الكوبايات والمجات والمشروبات',
    shortLabel: 'كوبايات ومجات',
    hint: 'كوبايات، مجات، فناجين شاي وقهوة، ترامس، برادات، كنك، دورق وشفشق',
    skuPrefix: 'CUP',
  },
  {
    handle: 'maaleq-washok',
    label: 'المعالق والشوك وأدوات التوزيع',
    shortLabel: 'معالق وتوزيع',
    hint: 'شنط معالق، أطقم معالق وشوك، أطقم توزيع، مغارف، مقصوصة',
    skuPrefix: 'CUT',
  },
  {
    handle: 'sakakin',
    label: 'السكاكين وأدوات التقطيع',
    shortLabel: 'سكاكين وتقطيع',
    hint: 'أطقم سكاكين، سكين شيف، ساطور، مقص مطبخ، مسن، ألواح تقطيع (بلانشة)',
    skuPrefix: 'KNF',
  },
  {
    handle: 'tanzim-matbakh',
    label: 'رفايع وتنظيم المطبخ',
    shortLabel: 'رفايع وتنظيم',
    hint: 'رفايع المطبخ، منظمات، علب ثلاجة وحفظ طعام، برطمانات توابل، مبشرات، مصافي',
    skuPrefix: 'ORG',
  },
];

/** Maps retired handles cleanly so old drafts never break. */
export const LEGACY_CATEGORY_HANDLE_MAP: Record<string, string> = {};

export const STORE_COLOR_PRESETS: string[] = [
  'أسود',
  'زيتي',
  'روز جولد',
  'جرانيت',
  'رمادي',
  'بيج',
  'كريمي',
  'أبيض',
  'أوف وايت',
  'أحمر',
  'نبيتي',
  'كحلي',
  'أخضر',
  'ذهبي',
  'فضي',
  'نحاسي',
  'بني',
  'تركواز',
  'بينك',
  'موف',
];

export const STORE_BADGE_PRESETS: string[] = ['جديد', 'عرض خاص', 'الأكثر مبيعاً'];

export function mapCategoryHandle(handle: string): string {
  return LEGACY_CATEGORY_HANDLE_MAP[handle] ?? handle;
}

export function getStoreCategoryLabel(handle: string): string {
  const mapped = mapCategoryHandle(handle);
  return STORE_CATEGORIES.find((cat) => cat.handle === mapped)?.label ?? handle;
}

export function getStoreCategory(handle: string): StoreCategory | undefined {
  const mapped = mapCategoryHandle(handle);
  return STORE_CATEGORIES.find((cat) => cat.handle === mapped);
}
