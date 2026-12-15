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
        telegram: draft.telegram.trim(),
        whatsapp: draft.whatsapp.trim(),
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
      aria-label="روابط الصفحات الثابتة للمنصات"
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-0 sm:p-3 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="bg-white w-full h-full sm:h-auto sm:max-w-xl sm:rounded-3xl shadow-2xl border-0 sm:border sm:border-slate-200 overflow-hidden sm:my-auto flex flex-col"
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
              <Link2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                روابط الصفحات الثابتة للمنصات
              </h2>
              <p className="text-xs text-slate-500">
                تُضاف مرة واحدة هنا وتظهر تلقائياً في كل منتج للفتح السريع والنشر
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="إغلاق"
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
          {PLATFORMS.map((platform) => {
            const val = draft[platform.key];
            const previewUrl = val.trim() ? normalizeUrl(val) : '';
            return (
              <div
                key={platform.key}
                className={`p-3.5 rounded-2xl border ${platform.borderAccent} bg-white space-y-2`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center ${platform.badgeBg} ${platform.badgeText}`}
                    >
                      <PlatformIcon platform={platform.key} className="w-4 h-4" />
                    </span>
                    <span className="font-bold text-sm text-slate-900">
                      رابط صفحة {platform.label}
                    </span>
                  </div>
                  {previewUrl && (
                    <a
                      href={previewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-slate-900"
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
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 sm:py-2 text-base sm:text-sm font-mono focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
            );
          })}
        </div>

        <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-t border-slate-200 bg-white flex items-center justify-end gap-2 sticky bottom-0">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="flex-1 sm:flex-none px-4 py-2.5 sm:py-2 rounded-xl border border-slate-300 text-slate-700 text-sm font-bold hover:bg-slate-100"
          >
            إلغاء
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex-[2] sm:flex-none inline-flex items-center justify-center gap-1.5 px-5 py-2.5 sm:py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'جاري الحفظ...' : 'حفظ الروابط'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
