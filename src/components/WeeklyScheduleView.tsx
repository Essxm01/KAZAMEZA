import {
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Clock,
  Edit3,
  Film,
  Loader2,
  Package,
  Sparkles,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Product } from '../types';
import { isVideoMedia } from '../utils/imageUtils';
import {
  formatArabicSchedule,
  formatArabicTimeOnly,
  getEgyptScheduleDays,
  getSocialLifecycleState,
  normalizeScheduledAt,
} from '../utils/scheduleUtils';
import type { EditorTab } from './ProductEditorModal';

interface WeeklyScheduleViewProps {
  products: Product[];
  now: Date;
  onOpen: (product: Product) => void;
  onEdit: (product: Product, initialTab?: EditorTab) => void;
  onQuickSchedule: (product: Product, scheduledAt: string) => Promise<void>;
}

function getEffectiveSocialState(product: Product, now: Date) {
  const isReschedulePending = Boolean(
    product.socialPublished &&
      (product.metaStatus === 'ready' || product.metaStatus === 'awaiting_approval'),
  );
  return isReschedulePending ? 'meta_pending' : getSocialLifecycleState(product, now);
}

export function WeeklyScheduleView({
  products,
  now,
  onOpen,
  onEdit,
  onQuickSchedule,
}: WeeklyScheduleViewProps) {
  const [weekIndex, setWeekIndex] = useState<0 | 1>(0);
  const [quickDraftDay, setQuickDraftDay] = useState<Record<string, string>>({});
  const [quickDraftSlot, setQuickDraftSlot] = useState<Record<string, string>>({});
  const [quickBusyId, setQuickBusyId] = useState<string | null>(null);

  const all14Days = useMemo(() => getEgyptScheduleDays(14, now), [now]);
  const weekDays = useMemo(
    () => (weekIndex === 0 ? all14Days.slice(0, 7) : all14Days.slice(7, 14)),
    [all14Days, weekIndex],
  );

  const { byDateKey, unscheduled, outsideWeek, weekTotal } = useMemo(() => {
    const validDateKeys = new Set(weekDays.map((d) => d.dateKey));
    const map: Record<string, Product[]> = {};
    for (const day of weekDays) {
      map[day.dateKey] = [];
    }

    const noDate: Product[] = [];
    const otherDates: Product[] = [];
    let countInWeek = 0;

    for (const p of products) {
      const norm = normalizeScheduledAt(p.scheduledAt);
      if (!norm) {
        noDate.push(p);
        continue;
      }
      const dateKey = norm.slice(0, 10);
      if (validDateKeys.has(dateKey)) {
        map[dateKey].push(p);
        countInWeek += 1;
      } else {
        otherDates.push(p);
      }
    }

    for (const key of Object.keys(map)) {
      map[key].sort((a, b) => {
        const diff = (b.scheduledAt ?? '').localeCompare(a.scheduledAt ?? '');
        if (diff !== 0) return diff;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
    }
    noDate.sort((a, b) => {
      const diff = b.updatedAt.localeCompare(a.updatedAt);
      if (diff !== 0) return diff;
      return b.createdAt.localeCompare(a.createdAt);
    });
    otherDates.sort((a, b) => {
      const diff = (b.scheduledAt ?? '').localeCompare(a.scheduledAt ?? '');
      if (diff !== 0) return diff;
      return b.updatedAt.localeCompare(a.updatedAt);
    });

    return {
      byDateKey: map,
      unscheduled: noDate,
      outsideWeek: otherDates,
      weekTotal: countInWeek,
    };
  }, [products, weekDays]);

  const firstDay = weekDays[0];
  const lastDay = weekDays[weekDays.length - 1];

  const getDefaultDayKey = (productId: string) => {
    const chosen = quickDraftDay[productId];
    if (chosen && weekDays.some((d) => d.dateKey === chosen && d.slots.some((s) => !s.isPast))) {
      return chosen;
    }
    return weekDays.find((d) => d.slots.some((s) => !s.isPast))?.dateKey ?? weekDays[0]?.dateKey ?? '';
  };

  const handleQuickAssign = async (product: Product) => {
    const dayKey = getDefaultDayKey(product.id);
    const dayObj = weekDays.find((d) => d.dateKey === dayKey);
    if (!dayObj) return;
    const chosenTimeKey = quickDraftSlot[product.id];
    const slotObj =
      (chosenTimeKey ? dayObj.slots.find((s) => s.timeKey === chosenTimeKey && !s.isPast) : undefined) ??
      dayObj.slots.find((s) => s.timeKey === '22:00' && !s.isPast) ??
      dayObj.slots.find((s) => !s.isPast);
    if (!slotObj) return;

    setQuickBusyId(product.id);
    try {
      await onQuickSchedule(product, slotObj.value);
    } finally {
      setQuickBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Calm Week Summary & 14-Day Week Switcher */}
      <div className="bg-white rounded-2xl border border-stone-200/80 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-[0_1px_2px_rgba(24,24,27,0.03)]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-stone-100 text-zinc-800 flex items-center justify-center shrink-0">
            <CalendarDays className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-zinc-900">
              {weekIndex === 0 ? 'جدول الأسبوع الحالي (٧ أيام)' : 'جدول الأسبوع القادم (٨–١٤ يوم)'}
            </h2>
            {firstDay && lastDay && (
              <p className="text-[11px] font-medium text-stone-500">
                {firstDay.weekday} {firstDay.dayNumberAr} {firstDay.monthName} — {lastDay.weekday}{' '}
                {lastDay.dayNumberAr} {lastDay.monthName} (بتوقيت مصر)
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Week Switcher */}
          <div className="inline-flex items-center gap-0.5 p-1 rounded-xl bg-stone-100 border border-stone-200/70">
            <button
              type="button"
              onClick={() => setWeekIndex(0)}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                weekIndex === 0
                  ? 'bg-white text-zinc-900 shadow-2xs'
                  : 'text-stone-600 hover:text-zinc-900'
              }`}
            >
              الأسبوع الحالي
            </button>
            <button
              type="button"
              onClick={() => setWeekIndex(1)}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                weekIndex === 1
                  ? 'bg-white text-zinc-900 shadow-2xs'
                  : 'text-stone-600 hover:text-zinc-900'
              }`}
            >
              الأسبوع القادم
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-xs font-bold">
            <span className="px-2.5 py-1 rounded-xl bg-stone-100 text-zinc-800 tabular-nums">
              {weekTotal.toLocaleString('ar-EG')} منشور
            </span>
            {unscheduled.length > 0 && (
              <span className="px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-200/80 text-amber-800 tabular-nums">
                {unscheduled.length.toLocaleString('ar-EG')} بدون موعد
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 7-Day Calendar Grid with Explicit Arabic Weekday Names */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
        {weekDays.map((day) => {
          const items = byDateKey[day.dateKey] ?? [];
          return (
            <div
              key={day.dateKey}
              className={`bg-white rounded-2xl border flex flex-col overflow-hidden transition-colors ${
                day.isToday
                  ? 'border-zinc-900/25 shadow-[0_2px_10px_rgba(24,24,27,0.05)]'
                  : 'border-stone-200/80 shadow-[0_1px_2px_rgba(24,24,27,0.03)]'
              }`}
            >
              {/* Day Header */}
              <div
                className={`px-3.5 py-2.5 border-b flex items-center justify-between gap-2 ${
                  day.isToday
                    ? 'bg-zinc-900 text-white border-zinc-900'
                    : 'bg-stone-50/90 text-zinc-900 border-stone-200/70'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-extrabold text-sm">{day.weekday}</span>
                  <span
                    className={`text-xs font-semibold ${
                      day.isToday ? 'text-stone-300' : 'text-stone-500'
                    }`}
                  >
                    {day.dayNumberAr} {day.monthName}
                  </span>
                  {day.isToday && (
                    <span className="px-1.5 py-0.5 rounded-md bg-[#EA580C] text-white text-[10px] font-extrabold">
                      اليوم
                    </span>
                  )}
                  {day.isTomorrow && (
                    <span className="px-1.5 py-0.5 rounded-md bg-stone-200 text-zinc-800 text-[10px] font-extrabold">
                      غداً
                    </span>
                  )}
                </div>

                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums shrink-0 ${
                    day.isToday
                      ? 'bg-white/15 text-white'
                      : items.length > 0
                        ? 'bg-white border border-stone-200 text-zinc-800'
                        : 'text-stone-400'
                  }`}
                >
                  {items.length > 0 ? items.length.toLocaleString('ar-EG') : 'متاح'}
                </span>
              </div>

              {/* Day Items */}
              <div className="p-2.5 flex-1 flex flex-col gap-2 min-h-[124px]">
                {items.length === 0 ? (
                  <div className="flex-1 rounded-xl border border-dashed border-stone-200/90 bg-stone-50/50 flex flex-col items-center justify-center text-center px-3 py-5 text-stone-400">
                    <span className="text-xs font-semibold">لا توجد منشورات بعد</span>
                    <span className="text-[10.5px] mt-0.5">ذروة Meta: ٢ م • ١٠ م • ١١ م</span>
                  </div>
                ) : (
                  items.map((product) => {
                    const state = getEffectiveSocialState(product, now);
                    const timeText = formatArabicTimeOnly(product.scheduledAt);
                    const firstPhoto = product.images.find((img) => !isVideoMedia(img));
                    const hasVideo = product.images.some((img) => isVideoMedia(img));

                    return (
                      <div
                        key={product.id}
                        className="group rounded-xl border border-stone-200/80 hover:border-stone-300 bg-stone-50/50 hover:bg-white p-2 flex items-start gap-2.5 transition-all"
                      >
                        <button
                          type="button"
                          onClick={() => onOpen(product)}
                          className="w-12 h-12 rounded-lg overflow-hidden bg-stone-200/70 shrink-0 relative focus:outline-none"
                        >
                          {firstPhoto ? (
                            <img
                              src={firstPhoto.url}
                              alt={product.name}
                              className="w-full h-full object-cover"
                            />
                          ) : hasVideo ? (
                            <div className="w-full h-full bg-zinc-900 text-white flex items-center justify-center">
                              <Film className="w-4 h-4" />
                            </div>
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-stone-400">
                              <Package className="w-4 h-4" />
                            </div>
                          )}
                        </button>

                        <div className="flex-1 min-w-0 space-y-1">
                          <button
                            type="button"
                            onClick={() => onOpen(product)}
                            className="block w-full text-right text-xs font-extrabold text-zinc-900 group-hover:text-[#EA580C] line-clamp-2 leading-snug transition-colors"
                          >
                            {product.name}
                          </button>

                          <div className="flex items-center justify-between gap-1.5 flex-wrap">
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-stone-600">
                              <CalendarClock className="w-3 h-3 text-stone-400 shrink-0" />
                              <span>{timeText}</span>
                            </span>

                            {state === 'published_live' ? (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">
                                <CheckCircle2 className="w-2.5 h-2.5" />
                                <span>تم النشر</span>
                              </span>
                            ) : state === 'scheduled_future' ? (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-sky-100 text-sky-800 text-[10px] font-extrabold">
                                <Clock className="w-2.5 h-2.5" />
                                <span>مجدول</span>
                              </span>
                            ) : state === 'meta_pending' ? (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-orange-100 text-[#EA580C] text-[10px] font-extrabold">
                                <Loader2 className="w-2.5 h-2.5 animate-spin" />
                                <span>قيد Meta</span>
                              </span>
                            ) : (
                              <span className="px-1.5 py-0.5 rounded-md bg-stone-200/80 text-stone-700 text-[10px] font-bold">
                                مسودة
                              </span>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onEdit(product, 'social')}
                          title="تعديل موعد المنشور"
                          aria-label="تعديل موعد المنشور"
                          className="p-1.5 rounded-lg text-stone-400 hover:text-zinc-900 hover:bg-stone-100 shrink-0 transition-colors"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </section>

      {/* Unscheduled Drafts Strip with Inline Quick Scheduler (Real Meta Active Times ONLY) */}
      {unscheduled.length > 0 && (
        <section className="bg-white rounded-2xl border border-stone-200/80 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs sm:text-sm font-extrabold text-zinc-900">
                توزيع سريع للمنتجات بدون موعد ({unscheduled.length.toLocaleString('ar-EG')})
              </h3>
              <p className="inline-flex items-center gap-1 text-[11px] font-medium text-stone-500 mt-0.5">
                <Sparkles className="w-3 h-3 text-[#EA580C] shrink-0" />
                <span>
                  أوقات ذروة موثوقة من Meta Business Suite لجمهور Kazameza2020 (ربات البيوت والعرايس):{' '}
                  <strong className="text-zinc-700">٢:٠٠ م</strong> بديل نهاري •{' '}
                  <strong className="text-zinc-700">٧:٠٠ م</strong> بداية المساء •{' '}
                  <strong className="text-zinc-700">١٠:٠٠ م</strong> ذروة •{' '}
                  <strong className="text-zinc-700">١١:٠٠ م</strong> أعلى ذروة
                </span>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
            {unscheduled.map((product) => {
              const firstPhoto = product.images.find((img) => !isVideoMedia(img));
              const selectedDayKey = getDefaultDayKey(product.id);
              const selectedDayObj =
                weekDays.find((d) => d.dateKey === selectedDayKey) ?? weekDays[0];
              const availableSlots = selectedDayObj?.slots ?? [];
              const preferredTimeKey =
                quickDraftSlot[product.id] &&
                availableSlots.some((s) => s.timeKey === quickDraftSlot[product.id] && !s.isPast)
                  ? quickDraftSlot[product.id]
                  : (availableSlots.find((s) => s.timeKey === '22:00' && !s.isPast)?.timeKey ??
                    availableSlots.find((s) => !s.isPast)?.timeKey ??
                    '22:00');
              const isBusy = quickBusyId === product.id;

              return (
                <div
                  key={product.id}
                  className="rounded-xl border border-stone-200/80 bg-stone-50/60 p-3 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <button
                      type="button"
                      onClick={() => onOpen(product)}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-right"
                    >
                      <div className="w-10 h-10 rounded-lg overflow-hidden bg-stone-200/70 shrink-0 flex items-center justify-center text-stone-400">
                        {firstPhoto ? (
                          <img
                            src={firstPhoto.url}
                            alt={product.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Package className="w-4 h-4" />
                        )}
                      </div>
                      <span className="text-xs font-extrabold text-zinc-900 truncate">
                        {product.name}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onEdit(product, 'social')}
                      className="shrink-0 text-[11px] font-bold text-stone-500 hover:text-zinc-900 underline"
                    >
                      فتح المحرر
                    </button>
                  </div>

                  {/* Quick day + Meta peak slot selector */}
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`اختر يوم النشر للمنتج ${product.name}`}
                      value={selectedDayKey}
                      onChange={(e) =>
                        setQuickDraftDay((prev) => ({ ...prev, [product.id]: e.target.value }))
                      }
                      className="rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-bold text-zinc-900 focus:outline-none focus:border-zinc-900"
                    >
                      {weekDays.map((d) => {
                        const allPast = d.slots.every((s) => s.isPast);
                        return (
                          <option key={d.dateKey} value={d.dateKey} disabled={allPast}>
                            {d.weekday} {d.dayNumberAr} {d.monthName}
                            {d.isToday ? ' (اليوم)' : d.isTomorrow ? ' (غداً)' : ''}
                          </option>
                        );
                      })}
                    </select>

                    <div className="flex items-center gap-1">
                      {availableSlots.map((slot) => {
                        const active = preferredTimeKey === slot.timeKey;
                        return (
                          <button
                            key={slot.timeKey}
                            type="button"
                            disabled={slot.isPast || isBusy}
                            onClick={() =>
                              setQuickDraftSlot((prev) => ({
                                ...prev,
                                [product.id]: slot.timeKey,
                              }))
                            }
                            title={`${slot.label} — ${slot.tag} (بتوقيت مصر)`}
                            className={`px-2 py-1.5 rounded-lg border text-[11px] font-bold transition-all disabled:opacity-35 disabled:cursor-not-allowed ${
                              active
                                ? 'bg-[#18181B] border-[#18181B] text-white'
                                : 'bg-white border-stone-200 text-stone-700 hover:bg-stone-100'
                            }`}
                          >
                            {slot.label}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      disabled={isBusy || availableSlots.every((s) => s.isPast)}
                      onClick={() => void handleQuickAssign(product)}
                      className="mr-auto inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] disabled:opacity-60 text-white text-[11px] font-extrabold transition-colors"
                    >
                      {isBusy ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <CalendarClock className="w-3 h-3" />
                      )}
                      <span>تعيين الموعد</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Past / Beyond-Selected-Week Scheduled Items */}
      {outsideWeek.length > 0 && (
        <section className="bg-white rounded-2xl border border-stone-200/80 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs sm:text-sm font-extrabold text-zinc-900">
              منشورات سابقة أو خارج نطاق هذا الأسبوع ({outsideWeek.length.toLocaleString('ar-EG')})
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {outsideWeek.map((product) => {
              const state = getEffectiveSocialState(product, now);
              const firstPhoto = product.images.find((img) => !isVideoMedia(img));
              return (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => onOpen(product)}
                  className="rounded-xl border border-stone-200/80 hover:border-stone-300 bg-stone-50/50 hover:bg-white p-2.5 flex items-center gap-2.5 text-right transition-all"
                >
                  <div className="w-10 h-10 rounded-lg overflow-hidden bg-stone-200/70 shrink-0 flex items-center justify-center text-stone-400">
                    {firstPhoto ? (
                      <img
                        src={firstPhoto.url}
                        alt={product.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Package className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-extrabold text-zinc-900 truncate">
                      {product.name}
                    </div>
                    <div className="text-[11px] font-semibold text-stone-500 truncate mt-0.5">
                      {formatArabicSchedule(product.scheduledAt)}
                    </div>
                  </div>
                  {state === 'published_live' ? (
                    <span className="px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-extrabold shrink-0">
                      منشور
                    </span>
                  ) : state === 'scheduled_future' ? (
                    <span className="px-1.5 py-0.5 rounded-md bg-sky-100 text-sky-800 text-[10px] font-extrabold shrink-0">
                      مجدول
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
