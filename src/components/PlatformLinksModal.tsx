import { ExternalLink, Link2, Save, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { PLATFORMS } from '../constants/platforms';
import { normalizeUrl } from '../services/storage';
import type { PlatformLinks } from '../types';
import { PlatformIcon } from './PlatformIcon';

interface PlatformLinksModalProps {
  links: PlatformLinks;
  onClose: () => void;
  onSave: (nextLinks: PlatformLinks) => Promise<void>;
}

export function PlatformLinksModal({ links, onClose, onSave }: PlatformLinksModalProps) {
  const [draft, setDraft] = useState<PlatformLinks>({ ...links });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose, saving]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        instagram: draft.instagram.trim(),
        facebook: draft.facebook.trim(),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="روابط صفحاتك الشخصية"
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="bg-[#F3F4F6] dark:bg-[#0e1015] w-full h-[85vh] sm:h-auto sm:max-w-xl rounded-t-[28px] sm:rounded-[28px] shadow-2xl border-0 sm:border sm:border-black/5 dark:sm:border-white/10 overflow-hidden sm:my-auto flex flex-col"
      >
        <div className="px-5 py-4 border-b border-slate-200/70 dark:border-white/10 bg-white dark:bg-[#171a21] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-orange-50 dark:bg-orange-950/50 text-[#FF4D00] flex items-center justify-center">
              <Link2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                روابط صفحاتك الثابتة
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                أضف روابطك مرة واحدة للفتح السريع من الرئيسية ومن داخل كل منتج
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="إغلاق"
            className="p-2 rounded-2xl bg-[#F3F4F6] dark:bg-[#21252d] hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto flex-1">
          {PLATFORMS.map((platform) => {
            const val = draft[platform.key];
            const previewUrl = val.trim() ? normalizeUrl(val) : '';
            return (
              <div
                key={platform.key}
                className={`bento-card p-4 rounded-[24px] border ${platform.borderAccent} space-y-2.5`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shadow-2xs ${platform.iconBgClass}`}
                    >
                      <PlatformIcon platform={platform.key} className="w-4 h-4" />
                    </span>
                    <span className="font-extrabold text-sm text-slate-900 dark:text-white">
                      رابط صفحتك على {platform.label}
                    </span>
                  </div>
                  {previewUrl && (
                    <a
                      href={previewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#FF4D00] hover:underline"
                    >
                      <span>تجربة الفتح</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>

                <input
                  type="text"
                  dir="ltr"
                  value={val}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, [platform.key]: e.target.value }))
                  }
                  placeholder={platform.linkPlaceholder}
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#F6F7F9] dark:bg-[#21252d] focus:bg-white dark:focus:bg-[#1c2029] px-3.5 py-2.5 text-base sm:text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FF4D00] transition-colors"
                />
              </div>
            );
          })}
        </div>

        <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-t border-slate-200/70 dark:border-white/10 bg-white dark:bg-[#171a21] flex items-center justify-end gap-2 sticky bottom-0">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="flex-1 sm:flex-none px-4 py-2.5 sm:py-2 rounded-2xl bg-[#F3F4F6] dark:bg-[#21252d] text-slate-700 dark:text-slate-200 text-sm font-bold hover:bg-slate-200 dark:hover:bg-slate-700"
          >
            إلغاء
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex-[2] sm:flex-none inline-flex items-center justify-center gap-1.5 px-5 py-2.5 sm:py-2 rounded-2xl bg-gradient-to-l from-[#FF5500] to-[#F43F00] hover:from-[#EB4E00] hover:to-[#DC3800] text-white text-sm font-extrabold disabled:opacity-60 shadow-[0_8px_20px_-6px_rgba(255,77,0,0.45)]"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'جاري الحفظ...' : 'حفظ الروابط'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
