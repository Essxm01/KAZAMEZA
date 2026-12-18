import { AlertTriangle, HardDrive } from 'lucide-react';
import type { StorageUsageStats } from '../types';

interface StorageUsageBarProps {
  usage: StorageUsageStats | null;
  variant?: 'pill' | 'bar';
}

export function StorageUsageBar({ usage, variant = 'bar' }: StorageUsageBarProps) {
  if (!usage) return null;

  const isDanger = usage.percent > 85;
  const isWarning = usage.percent >= 65 && usage.percent <= 85;

  const dotColor = isDanger
    ? 'bg-rose-500'
    : isWarning
      ? 'bg-amber-500'
      : 'bg-emerald-500';

  const barColor = isDanger
    ? 'bg-rose-500'
    : isWarning
      ? 'bg-amber-500'
      : 'bg-emerald-500';

  if (variant === 'pill') {
    const usedText = usage.totalMB < 10 ? usage.totalMB.toFixed(1) : Math.round(usage.totalMB).toString();
    const limitText = usage.limitMB === 1024 ? '1 GB' : `${usage.limitMB} MB`;
    return (
      <div
        title={`مساحة صور Supabase: ${usage.totalMB.toFixed(2)} MB من أصل ${usage.limitMB} MB (${usage.fileCount} صورة)`}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition-colors ${
          isDanger
            ? 'bg-rose-50 border-rose-200 text-rose-700'
            : isWarning
              ? 'bg-amber-50 border-amber-200 text-amber-800'
              : 'bg-stone-100/80 border-stone-200/80 text-stone-600'
        }`}
      >
        <span className={`w-2 h-2 rounded-full shrink-0 ${dotColor}`} />
        <span dir="ltr" className="tabular-nums font-extrabold">
          {usedText} MB / {limitText}
        </span>
      </div>
    );
  }

  return (
    <div
      className={`rounded-xl border px-3 py-2 space-y-1.5 ${
        isDanger
          ? 'bg-rose-50/70 border-rose-200'
          : isWarning
            ? 'bg-amber-50/70 border-amber-200'
            : 'bg-stone-50 border-stone-200/80'
      }`}
    >
      <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-stone-600">
        <span className="inline-flex items-center gap-1.5 min-w-0">
          {isDanger ? (
            <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
          ) : (
            <HardDrive className="w-3.5 h-3.5 text-stone-400 shrink-0" />
          )}
          <span className="truncate">
            مساحة Supabase:{' '}
            <span dir="ltr" className="tabular-nums font-extrabold text-zinc-900">
              {usage.totalMB.toFixed(2)} MB / {usage.limitMB} MB
            </span>
          </span>
        </span>
        <span
          dir="ltr"
          className={`tabular-nums font-extrabold shrink-0 ${
            isDanger ? 'text-rose-700' : isWarning ? 'text-amber-700' : 'text-stone-500'
          }`}
        >
          {usage.percent < 1 && usage.totalBytes > 0 ? '<1%' : `${Math.round(usage.percent)}%`}
        </span>
      </div>

      <div className="w-full h-1 rounded-full overflow-hidden bg-stone-200/80">
        <div
          className={`h-full rounded-full transition-all duration-500 ${barColor}`}
          style={{ width: `${Math.max(usage.totalBytes > 0 ? 1.5 : 0, usage.percent)}%` }}
        />
      </div>

      {isDanger && (
        <p className="text-[11px] font-semibold text-rose-700 leading-snug">
          اقتربت المساحة المجانية (1 GB) من الامتلاء — يمكنك استخدام «تخفيف صور الأرشيف» للمنتجات المكتملة.
        </p>
      )}
    </div>
  );
}
