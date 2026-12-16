import { Check, ExternalLink, Link2, Save } from 'lucide-react';
import { useState } from 'react';
import { PLATFORMS } from '../constants/platforms';
import { normalizeUrl } from '../services/storage';
import type { PlatformLinks } from '../types';
import { PlatformIcon } from './PlatformIcon';

interface PagesViewProps {
  links: PlatformLinks;
  onSave: (nextLinks: PlatformLinks) => Promise<void>;
}

export function PagesView({ links, onSave }: PagesViewProps) {
  const [draft, setDraft] = useState<PlatformLinks>({ ...links });
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        instagram: draft.instagram.trim(),
        facebook: draft.facebook.trim(),
      });
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2400);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between px-1">
        <div>
          <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
            صفحاتي للنشر السريع
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            احفظ روابط صفحاتك مرة واحدة لفتحها بضغطة واحدة من أي مكان
          </p>
        </div>
        <div className="w-10 h-10 rounded-2xl bg-orange-50 dark:bg-orange-950/50 text-[#FF4D00] flex items-center justify-center shrink-0">
          <Link2 className="w-5 h-5" />
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {PLATFORMS.map((platform) => {
            const val = draft[platform.key];
            const previewUrl = val.trim() ? normalizeUrl(val) : '';
            return (
              <div
                key={platform.key}
                className={`bento-card rounded-[24px] p-4 sm:p-5 border ${platform.borderAccent} space-y-3.5`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span
                      className={`w-11 h-11 rounded-2xl flex items-center justify-center shadow-xs ${platform.iconBgClass}`}
                    >
                      <PlatformIcon platform={platform.key} className="w-5 h-5" />
                    </span>
                    <div>
                      <h3 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white">
                        صفحة {platform.label}
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {platform.subtitle}
                      </p>
                    </div>
                  </div>

                  {previewUrl && (
                    <a
                      href={previewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-extrabold transition-colors ${platform.linkClass}`}
                    >
                      <span>فتح الآن</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1.5">
                    رابط الصفحة
                  </label>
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
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-end gap-3">
          {savedToast && (
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
              <Check className="w-4 h-4" />
              تم حفظ الروابط بنجاح!
            </span>
          )}
          <button
            type="submit"
            disabled={saving}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-l from-[#FF5500] to-[#F43F00] hover:from-[#EB4E00] hover:to-[#DC3800] disabled:opacity-60 text-white text-sm font-extrabold shadow-[0_8px_20px_-6px_rgba(255,77,0,0.45)] transition-all"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'جاري الحفظ...' : 'حفظ روابط الصفحات'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
