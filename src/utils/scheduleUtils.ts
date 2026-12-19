import type { ProductImage } from '../types';
import { isJpegMedia, isVideoMedia } from './imageUtils';

export const INSTAGRAM_MAX_CAPTION_LENGTH = 2200;
export const INSTAGRAM_MIN_ASPECT_RATIO = 0.8; // 4:5 portrait
export const INSTAGRAM_MAX_ASPECT_RATIO = 1.91; // 1.91:1 landscape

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

export interface ScheduleTimeSlot {
  timeKey: string;
  label: string;
  tag: string;
  value: string;
  isPast: boolean;
}

export interface ScheduleDayGroup {
  dateKey: string;
  shortLabel: string;
  weekday: string;
  dayNumberAr: string;
  monthName: string;
  isToday: boolean;
  isTomorrow: boolean;
  slots: ScheduleTimeSlot[];
}

export const META_ACTIVE_SLOTS = [
  { hour: 14, minute: 0, timeKey: '14:00', label: '٢:٠٠ م', tag: 'نهاري' },
  { hour: 19, minute: 0, timeKey: '19:00', label: '٧:٠٠ م', tag: 'بداية المساء' },
  { hour: 22, minute: 0, timeKey: '22:00', label: '١٠:٠٠ م', tag: 'ذروة Meta' },
  { hour: 23, minute: 0, timeKey: '23:00', label: '١١:٠٠ م', tag: 'أعلى ذروة' },
] as const;

export function getEgyptScheduleDays(
  daysCount = 7,
  now: Date = new Date(),
  startOffset = 0,
): ScheduleDayGroup[] {
  const cairo = getCairoNowParts(now);
  const nowMinutes = cairo.hour * 60 + cairo.minute;
  const groups: ScheduleDayGroup[] = [];

  for (let i = 0; i < daysCount; i += 1) {
    const offset = startOffset + i;
    const d = addCalendarDays(cairo.year, cairo.month, cairo.day, offset);
    const utcDate = new Date(Date.UTC(d.year, d.month - 1, d.day));
    const weekday = ARABIC_WEEKDAYS[utcDate.getUTCDay()] ?? '';
    const dayNumberAr = d.day.toLocaleString('ar-EG');
    const monthName = ARABIC_MONTHS[d.month - 1] ?? '';
    const dateKey = `${d.year}-${pad2(d.month)}-${pad2(d.day)}`;
    const isToday = offset === 0;
    const isTomorrow = offset === 1;

    const shortLabel = isToday
      ? `اليوم • ${weekday}`
      : isTomorrow
        ? `غداً • ${weekday}`
        : `${weekday} ${dayNumberAr}`;

    const slots: ScheduleTimeSlot[] = META_ACTIVE_SLOTS.map((slot) => {
      const slotMinutes = slot.hour * 60 + slot.minute;
      // Meta requires scheduling at least 20 minutes in the future
      const isPast = isToday && slotMinutes <= nowMinutes + 25;
      return {
        timeKey: slot.timeKey,
        label: slot.label,
        tag: slot.tag,
        value: toDateTimeLocalString(d.year, d.month, d.day, slot.hour, slot.minute),
        isPast,
      };
    });

    groups.push({
      dateKey,
      shortLabel,
      weekday,
      dayNumberAr,
      monthName,
      isToday,
      isTomorrow,
      slots,
    });
  }

  return groups;
}

/**
 * Finds the earliest unoccupied Meta-active slot within the next 30 Cairo days.
 * Falls back to the first non-past slot if every slot in the horizon is taken.
 */
export function findNextAvailableMetaSlot(
  existingProducts: { scheduledAt?: string | null }[],
  now: Date = new Date(),
): string | null {
  const occupied = new Set<string>();
  for (const p of existingProducts) {
    const norm = normalizeScheduledAt(p.scheduledAt);
    if (norm) occupied.add(norm);
  }
  const days = getEgyptScheduleDays(30, now);
  let fallback: string | null = null;
  for (const day of days) {
    for (const slot of day.slots) {
      if (slot.isPast) continue;
      if (!fallback) fallback = slot.value;
      if (!occupied.has(slot.value)) {
        return slot.value;
      }
    }
  }
  return fallback;
}

export function getEgyptSchedulePresets(now: Date = new Date()): SchedulePreset[] {
  const cairo = getCairoNowParts(now);
  const nowMinutes = cairo.hour * 60 + cairo.minute;

  // Real Meta Business Suite Active Times for Kazameza2020 / kazameza2020_
  // 1. Peak 10:00 PM (today if <= 21:30, else tomorrow)
  const peak10Offset = nowMinutes > 21 * 60 + 30 ? 1 : 0;
  const peak10Date = addCalendarDays(cairo.year, cairo.month, cairo.day, peak10Offset);

  // 2. Top Peak 11:00 PM (today if <= 22:30, else tomorrow)
  const peak11Offset = nowMinutes > 22 * 60 + 30 ? 1 : 0;
  const peak11Date = addCalendarDays(cairo.year, cairo.month, cairo.day, peak11Offset);

  // 3. Next day 10:00 PM (avoid duplicating preset 1: if preset 1 is tomorrow, shift to day after tomorrow)
  const next10Offset = peak10Offset === 0 ? 1 : 2;
  const next10Date = addCalendarDays(cairo.year, cairo.month, cairo.day, next10Offset);

  // 4. Next day 11:00 PM (avoid duplicating preset 2: if preset 2 is tomorrow, shift to day after tomorrow)
  const next11Offset = peak11Offset === 0 ? 1 : 2;
  const next11Date = addCalendarDays(cairo.year, cairo.month, cairo.day, next11Offset);

  // 5. Evening start 7:00 PM (today if <= 18:30, else tomorrow)
  const evening7Offset = nowMinutes > 18 * 60 + 30 ? 1 : 0;
  const evening7Date = addCalendarDays(cairo.year, cairo.month, cairo.day, evening7Offset);

  // 6. Daytime alternative 2:00 PM (today if <= 13:30, else tomorrow)
  const noonOffset = nowMinutes > 13 * 60 + 30 ? 1 : 0;
  const noonDate = addCalendarDays(cairo.year, cairo.month, cairo.day, noonOffset);

  return [
    {
      id: 'meta-peak-10pm',
      label: 'ذروة Meta (١٠:٠٠ م)',
      sublabel: peak10Offset === 0 ? 'اليوم' : 'غداً',
      value: toDateTimeLocalString(peak10Date.year, peak10Date.month, peak10Date.day, 22, 0),
    },
    {
      id: 'meta-top-peak-11pm',
      label: 'أعلى ذروة (١١:٠٠ م)',
      sublabel: peak11Offset === 0 ? 'اليوم' : 'غداً',
      value: toDateTimeLocalString(peak11Date.year, peak11Date.month, peak11Date.day, 23, 0),
    },
    {
      id: 'meta-next-10pm',
      label: next10Offset === 1 ? 'غداً ١٠:٠٠ م' : 'بعد غدٍ ١٠:٠٠ م',
      sublabel: 'ذروة Meta',
      value: toDateTimeLocalString(next10Date.year, next10Date.month, next10Date.day, 22, 0),
    },
    {
      id: 'meta-next-11pm',
      label: next11Offset === 1 ? 'غداً ١١:٠٠ م' : 'بعد غدٍ ١١:٠٠ م',
      sublabel: 'أعلى ذروة',
      value: toDateTimeLocalString(next11Date.year, next11Date.month, next11Date.day, 23, 0),
    },
    {
      id: 'meta-evening-7pm',
      label: 'بداية المساء (٧:٠٠ م)',
      sublabel: evening7Offset === 0 ? 'اليوم' : 'غداً',
      value: toDateTimeLocalString(evening7Date.year, evening7Date.month, evening7Date.day, 19, 0),
    },
    {
      id: 'meta-noon-2pm',
      label: 'فترة الظهر (٢:٠٠ م)',
      sublabel: noonOffset === 0 ? 'اليوم' : 'غداً',
      value: toDateTimeLocalString(noonDate.year, noonDate.month, noonDate.day, 14, 0),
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

export function formatArabicTimeOnly(scheduledAt: string | null): string {
  const normalized = normalizeScheduledAt(scheduledAt);
  if (!normalized) return '';
  const [, timePart] = normalized.split('T');
  const [hh, mm] = timePart.split(':').map(Number);
  if (Number.isNaN(hh) || Number.isNaN(mm)) return '';
  const isPm = hh >= 12;
  const hour12 = hh % 12 === 0 ? 12 : hh % 12;
  const period = isPm ? 'م' : 'ص';
  const hourAr = hour12.toLocaleString('ar-EG');
  const minAr = pad2(mm).replace(/\d/g, (digit) => '٠١٢٣٤٥٦٧٨٩'[Number(digit)] ?? digit);
  return `${hourAr}:${minAr} ${period}`;
}

export function validateProductForMeta(product: {
  images: ProductImage[];
  content: { instagram: string; facebook: string };
  scheduledAt: string | null;
}): {
  errors: string[];
  warnings: string[];
  firstMissingTab?: 'basics' | 'social';
} {
  const errors: string[] = [];
  const warnings: string[] = [];
  let firstMissingTab: 'basics' | 'social' | undefined;

  const photos = product.images.filter((item) => !isVideoMedia(item));
  const videos = product.images.filter((item) => isVideoMedia(item));
  if (product.images.length === 0) {
    errors.push('إضافة صورة أو فيديو واحد على الأقل للمنتج');
    firstMissingTab ??= 'basics';
  } else {
    if (photos.length > 10) {
      warnings.push(
        `المنتج يحتوي على ${photos.length.toLocaleString('ar-EG')} صورة — الحد الأقصى لإنستجرام هو ١٠ صور في المنشور الواحد.`,
      );
    }
    const nonJpegPhotos = photos.filter((img) => !isJpegMedia(img));
    if (nonJpegPhotos.length > 0) {
      warnings.push(
        `يوجد ${nonJpegPhotos.length.toLocaleString('ar-EG')} صورة ليست بصيغة JPEG — Instagram Graph API يتطلب صور JPEG للنشر التلقائي.`,
      );
    }
    if (photos.length > 0 && videos.length > 0) {
      warnings.push(
        'المنتج يحتوي على صور وفيديو معاً — فيسبوك لا يخلط صور وفيديو في منشور واحد عادي (حدّد إن كان سيُنشر كصور أو كفيديو/Reels).',
      );
    }
  }

  const igText = product.content.instagram.trim() || product.content.facebook.trim();
  if (igText.length > INSTAGRAM_MAX_CAPTION_LENGTH) {
    warnings.push(
      `نص إنستجرام (${igText.length.toLocaleString('ar-EG')} حرف) يتجاوز الحد الأقصى (${INSTAGRAM_MAX_CAPTION_LENGTH.toLocaleString('ar-EG')} حرف).`,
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

  return { errors, warnings, firstMissingTab };
}

export type SocialLifecycleState =
  | 'published_live'
  | 'scheduled_future'
  | 'meta_pending'
  | 'unpublished';

export function getSocialLifecycleState(
  product: {
    socialPublished: boolean;
    metaStatus: string;
    scheduledAt: string | null;
  },
  now: Date = new Date(),
): SocialLifecycleState {
  if (product.socialPublished) {
    if (product.scheduledAt && !isScheduledInPast(product.scheduledAt, now)) {
      return 'scheduled_future';
    }
    return 'published_live';
  }
  if (product.metaStatus === 'ready' || product.metaStatus === 'awaiting_approval') {
    return 'meta_pending';
  }
  return 'unpublished';
}

export function getFacebookPostUrl(fbPostId?: string): string | null {
  if (!fbPostId || !fbPostId.trim()) return null;
  const trimmed = fbPostId.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const parts = trimmed.split('_');
  if (parts.length === 2 && /^\d+$/.test(parts[0]) && /^\d+$/.test(parts[1])) {
    return `https://www.facebook.com/${parts[0]}/posts/${parts[1]}`;
  }
  return `https://www.facebook.com/${encodeURIComponent(trimmed)}`;
}
