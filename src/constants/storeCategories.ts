export interface StoreCategory {
  handle: string;
  label: string;
}

export const STORE_CATEGORIES: StoreCategory[] = [
  { handle: 'atsam-halal', label: 'أطقم الحلل' },
  { handle: 'sawani-furn', label: 'الصواني وأدوات الفرن' },
  { handle: 'maaleq-washok', label: 'المعالق والشوك' },
  { handle: 'sakakin', label: 'السكاكين' },
  { handle: 'kobayat', label: 'أطقم الكوبايات' },
  { handle: 'taqdim', label: 'أطقم التقديم' },
  { handle: 'tanzim-matbakh', label: 'تنظيم المطبخ' },
  { handle: 'matbakh-aroosa', label: 'تجهيز مطبخ العروسة' },
];

export const STORE_COLOR_PRESETS: string[] = [
  'أسود',
  'جرانيت',
  'رمادي',
  'بيج',
  'كريمي',
  'أبيض',
  'أحمر',
  'نبيتي',
  'كحلي',
  'أخضر',
  'ذهبي',
  'فضي',
];

export const STORE_BADGE_PRESETS: string[] = ['جديد', 'عرض خاص', 'الأكثر مبيعاً'];

export function getStoreCategoryLabel(handle: string): string {
  return STORE_CATEGORIES.find((cat) => cat.handle === handle)?.label ?? handle;
}
