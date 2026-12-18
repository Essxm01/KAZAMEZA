import type { PublishTarget, StoreProductData } from '../types';

const CAIRO_TIMEZONE = 'Africa/Cairo';

interface CairoDateParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  weekdayIndex: number; // 0 = Sunday, 5 = Friday
}

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

const ARABIC_WEEKDAYS = [
  'الأحد',
  'الاثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
  'السبت',
];

const ARABIC_MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function getCairoNowParts(now: Date = new Date()): CairoDateParts {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: CAIRO_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    weekday: 'short',
    hour12: false,
  });

  const parts = formatter.formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';

  const rawHour = Number(get('hour'));
  return {
    year: Number(get('year')),
    month: Number(get('month')),
    day: Number(get('day')),
    hour: rawHour === 24 ? 0 : rawHour,
    minute: Number(get('minute')),
    weekdayIndex: WEEKDAY_MAP[get('weekday')] ?? 0,
  };
}

function addCalendarDays(year: number, month: number, day: number, daysToAdd: number) {
  const d = new Date(Date.UTC(year, month - 1, day + daysToAdd));
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
  };
}

export function toDateTimeLocalString(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
): string {
  return `${year}-${pad2(month)}-${pad2(day)}T${pad2(hour)}:${pad2(minute)}`;
}

export function normalizeScheduledAt(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const match = trimmed.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
  if (!match) return null;
  return `${match[1]}T${match[2]}`;
}

export function isScheduledInPast(scheduledAt: string | null, now: Date = new Date()): boolean {
  const normalized = normalizeScheduledAt(scheduledAt);
  if (!normalized) return false;
  const cairo = getCairoNowParts(now);
  const nowKey = toDateTimeLocalString(
    cairo.year,
    cairo.month,
    cairo.day,
    cairo.hour,
    cairo.minute,
  );
  return normalized <= nowKey;
}

export interface SchedulePreset {
  id: string;
  label: string;
  sublabel: string;
  value: string;
}

export function getEgyptSchedulePresets(now: Date = new Date()): SchedulePreset[] {
  const cairo = getCairoNowParts(now);

  // 1. Evening peak (8:30 PM): today if before 8:00 PM Cairo time, else tomorrow
  const eveningPeakDayOffset = cairo.hour < 20 ? 0 : 1;
  const eveningPeakDate = addCalendarDays(cairo.year, cairo.month, cairo.day, eveningPeakDayOffset);

  // 2. Tomorrow 2:30 PM
  const tomorrow = addCalendarDays(cairo.year, cairo.month, cairo.day, 1);

  // 3. Upcoming Friday 4:00 PM
  let daysUntilFriday = (5 - cairo.weekdayIndex + 7) % 7;
  if (daysUntilFriday === 0 && (cairo.hour > 15 || (cairo.hour === 15 && cairo.minute >= 30))) {
    daysUntilFriday = 7;
  }
  const fridayDate = addCalendarDays(cairo.year, cairo.month, cairo.day, daysUntilFriday);

  return [
    {
      id: 'evening-peak',
      label: 'ذروة المساء (٨:٣٠ م)',
      sublabel: eveningPeakDayOffset === 0 ? 'اليوم' : 'غداً',
      value: toDateTimeLocalString(
        eveningPeakDate.year,
        eveningPeakDate.month,
        eveningPeakDate.day,
        20,
        30,
      ),
    },
    {
      id: 'tomorrow-afternoon',
      label: 'غداً ٢:٣٠ ظ',
      sublabel: 'فترة إضافية',
      value: toDateTimeLocalString(tomorrow.year, tomorrow.month, tomorrow.day, 14, 30),
    },
    {
      id: 'tomorrow-evening',
      label: 'غداً ٨:٣٠ م',
      sublabel: 'ذروة المساء',
      value: toDateTimeLocalString(tomorrow.year, tomorrow.month, tomorrow.day, 20, 30),
    },
    {
      id: 'next-friday',
      label: 'الجمعة ٤:٠٠ عصراً',
      sublabel: daysUntilFriday === 0 ? 'اليوم' : 'الجمعة القادمة',
      value: toDateTimeLocalString(fridayDate.year, fridayDate.month, fridayDate.day, 16, 0),
    },
  ];
}

export function formatArabicSchedule(scheduledAt: string | null): string {
  const normalized = normalizeScheduledAt(scheduledAt);
  if (!normalized) return '';
  const [datePart, timePart] = normalized.split('T');
  const [y, m, d] = datePart.split('-').map(Number);
  const [hh, mm] = timePart.split(':').map(Number);
  if (!y || !m || !d || Number.isNaN(hh) || Number.isNaN(mm)) return normalized;

  const utcDate = new Date(Date.UTC(y, m - 1, d));
  const weekday = ARABIC_WEEKDAYS[utcDate.getUTCDay()] ?? '';
  const monthName = ARABIC_MONTHS[m - 1] ?? '';

  const isPm = hh >= 12;
  const hour12 = hh % 12 === 0 ? 12 : hh % 12;
  const period = isPm ? 'م' : 'ص';
  const dayAr = d.toLocaleString('ar-EG');
  const hourAr = hour12.toLocaleString('ar-EG');
  const minAr = pad2(mm).replace(/\d/g, (digit) => '٠١٢٣٤٥٦٧٨٩'[Number(digit)] ?? digit);

  return `${weekday} ${dayAr} ${monthName} • ${hourAr}:${minAr} ${period}`;
}

export function validateProductForMeta(product: {
  images: { id: string }[];
  content: { instagram: string; facebook: string };
  scheduledAt: string | null;
  publishTarget?: PublishTarget;
  storeData?: StoreProductData;
}): {
  errors: string[];
  warnings: string[];
  firstMissingTab?: 'basics' | 'social' | 'store';
} {
  const errors: string[] = [];
  const warnings: string[] = [];
  let firstMissingTab: 'basics' | 'social' | 'store' | undefined;

  if (product.images.length === 0) {
    errors.push('إضافة صورة واحدة على الأقل للمنتج');
    firstMissingTab ??= 'basics';
  } else if (product.images.length > 10) {
    warnings.push(
      `المنتج يحتوي على ${product.images.length.toLocaleString('ar-EG')} صورة — الحد الأقصى لإنستجرام هو ١٠ صور في المنشور الواحد.`,
    );
  }

  const hasText =
    product.content.facebook.trim().length > 0 || product.content.instagram.trim().length > 0;
  if (!hasText) {
    errors.push('كتابة نص منشور واحد على الأقل (فيسبوك أو إنستجرام)');
    firstMissingTab ??= 'social';
  }

  const normalizedSchedule = normalizeScheduledAt(product.scheduledAt);
  if (!normalizedSchedule) {
    errors.push('تحديد تاريخ ووقت الجدولة بتوقيت مصر');
    firstMissingTab ??= 'social';
  } else if (isScheduledInPast(normalizedSchedule)) {
    errors.push('موعد الجدولة المحدد في الماضي — اختر وقتاً مستقبلياً');
    firstMissingTab ??= 'social';
  }

  if (product.publishTarget === 'social_store') {
    const store = product.storeData;
    if (!store || store.categoryHandles.length === 0) {
      errors.push('اختيار قسم واحد على الأقل للمتجر');
      firstMissingTab ??= 'store';
    }

    if (!store) {
      errors.push('إدخال سعر صالح (> ٠) في بيانات المتجر');
      firstMissingTab ??= 'store';
    } else if (store.pricingMode === 'single') {
      if (!store.basePrice || store.basePrice <= 0) {
        errors.push('إدخال سعر صالح (> ٠) للمنتج في بيانات المتجر');
        firstMissingTab ??= 'store';
      }
    } else {
      const validVariants = store.variants.filter(
        (v) => v.size.trim().length > 0 && v.price > 0,
      );
      if (validVariants.length === 0) {
        errors.push('إضافة مقاس واحد على الأقل باسم وسعر صالح (> ٠) في بيانات المتجر');
        firstMissingTab ??= 'store';
      }
    }
  }

  return { errors, warnings, firstMissingTab };
}
