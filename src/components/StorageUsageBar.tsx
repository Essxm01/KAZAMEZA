import { AlertTriangle, HardDrive } from 'lucide-react';
import type { StorageUsageStats } from '../types';

interface StorageUsageBarProps {
  usage: StorageUsageStats | null;
  compact?: boolean;
  tone?: 'light' | 'orange';
}

export function StorageUsageBar({
  usage,
  compact = false,
  tone = 'light',
}: StorageUsageBarProps) {
  if (!usage) return null;

  const isDanger = usage.percent > 85;
  const isWarning = usage.percent >= 65 && usage.percent <= 85;

  const barColor =
    tone === 'orange'
      ? isDanger
        ? 'bg-rose-200'
        : isWarning
          ? 'bg-amber-200'
          : 'bg-emerald-200'
      : isDanger
        ? 'bg-rose-600'
        : isWarning
          ? 'bg-amber-500'
          : 'bg-emerald-500';

  const statusTextColor =
    tone === 'orange'
      ? isDanger
        ? 'text-rose-100'
        : isWarning
          ? 'text-amber-100'
          : 'text-white/90'
      : isDanger
        ? 'text-rose-700'
        : isWarning
          ? 'text-amber-700'
          : 'text-emerald-700';

  const containerClass =
    tone === 'orange'
      ? 'pt-2 border-t border-white/15 space-y-1'
      : `rounded-2xl border p-2.5 sm:p-3 space-y-1.5 ${
          isDanger
            ? 'bg-rose-50/90 border-rose-200'
            : isWarning
              ? 'bg-amber-50/90 border-amber-200'
              : 'bg-[#F6F7F9] border-slate-200/80'
        }`;

  const trackClass = tone === 'orange' ? 'bg-white/20' : 'bg-slate-200/90';

  const usedFormatted = usage.totalMB.toFixed(2);

  return (
    <div className={containerClass}>
      <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
        <span
          className={`inline-flex items-center gap-1.5 min-w-0 ${
            tone === 'orange' ? 'text-white/95' : 'text-slate-700'
          }`}
        >
          {isDanger ? (
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <HardDrive className="w-3.5 h-3.5 shrink-0 opacity-85" />
          )}
          <span className="truncate">
            مساحة الصور:{' '}
            <span dir="ltr" className="tabular-nums font-extrabold">
              {usedFormatted} MB / {usage.limitMB} MB
            </span>
          </span>
        </span>

        <span dir="ltr" className={`tabular-nums font-extrabold shrink-0 ${statusTextColor}`}>
          {usage.percent < 1 && usage.totalBytes > 0
            ? '<1%'
            : `${Math.round(usage.percent)}%`}
        </span>
      </div>

      <div className={`w-full h-1.5 rounded-full overflow-hidden ${trackClass}`}>
        <div
          className={`h-full rounded-full transition-all duration-500 ${barColor}`}
          style={{ width: `${Math.max(usage.totalBytes > 0 ? 1.5 : 0, usage.percent)}%` }}
        />
      </div>

      {!compact && isDanger && (
        <p className="text-[11px] font-bold text-rose-700 leading-snug">
          تنبيه: اقتربت مساحة باقة Supabase المجانية (1 GB) من الامتلاء — احذف صور المنتجات القديمة المنتهية لتفادي توقف الرفع.
        </p>
      )}
      {!compact && !isDanger && isWarning && (
        <p className="text-[11px] font-semibold text-amber-800 leading-snug">
          تم استهلاك أكثر من ٦٥٪ من مساحة التخزين المجانية — يمكنك استخدام زر «تخفيف صور الأرشيف» للمنتجات التي اكتمل نشرها لتوفير المساحة.
        </p>
      )}
    </div>
  );
}
