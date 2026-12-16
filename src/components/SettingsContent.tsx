import {
  Cloud,
  CloudOff,
  Download,
  HardDrive,
  Lock,
  Moon,
  RotateCcw,
  Save,
  Store,
  Sun,
  Upload,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { isCloudConfigured } from '../services/storage';
import type { CloudSettings, ThemeMode } from '../types';

export interface SettingsContentProps {
  settings: CloudSettings;
  productCount: number;
  theme: ThemeMode;
  onChangeTheme: (next: ThemeMode) => void;
  onSaveSettings: (next: CloudSettings) => Promise<void>;
  onExportJson: () => void;
  onImportJson: (jsonText: string) => void;
  onResetDemo: () => void;
  onClose?: () => void;
}

export function SettingsContent({
  settings,
  productCount,
  theme,
  onChangeTheme,
  onSaveSettings,
  onExportJson,
  onImportJson,
  onResetDemo,
  onClose,
}: SettingsContentProps) {
  const [workspaceName, setWorkspaceName] = useState(settings.workspaceName);
  const [supabaseUrl, setSupabaseUrl] = useState(settings.supabaseUrl);
  const [supabaseAnonKey, setSupabaseAnonKey] = useState(settings.supabaseAnonKey);
  const [requireAuth, setRequireAuth] = useState(settings.requireAuth);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  const cloudActive = isCloudConfigured({
    workspaceName,
    supabaseUrl: supabaseUrl.trim(),
    supabaseAnonKey: supabaseAnonKey.trim(),
    requireAuth,
    platformLinks: settings.platformLinks,
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      await onSaveSettings({
        ...settings,
        workspaceName: workspaceName.trim() || 'استوديو المنتجات الشخصي',
        supabaseUrl: supabaseUrl.trim(),
        supabaseAnonKey: supabaseAnonKey.trim(),
        requireAuth,
      });
      setMessage({ type: 'ok', text: 'تم حفظ الإعدادات وتحديث الاتصال بنجاح.' });
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'تعذر حفظ الإعدادات.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDisconnectCloud = async () => {
    setSupabaseUrl('');
    setSupabaseAnonKey('');
    setRequireAuth(false);
    setSaving(true);
    setMessage(null);
    try {
      await onSaveSettings({
        ...settings,
        workspaceName: workspaceName.trim() || 'استوديو المنتجات الشخصي',
        supabaseUrl: '',
        supabaseAnonKey: '',
        requireAuth: false,
      });
      setMessage({ type: 'ok', text: 'تم التبديل إلى الوضع المحلي (التخزين في المتصفح).' });
    } finally {
      setSaving(false);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMessage(null);
    try {
      const text = await file.text();
      onImportJson(text);
      setMessage({ type: 'ok', text: 'تم استيراد المنتجات بنجاح.' });
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'ملف غير صالح.',
      });
    } finally {
      if (importInputRef.current) importInputRef.current.value = '';
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-4">
      {message && (
        <div
          className={`p-3.5 rounded-2xl text-sm font-semibold border ${
            message.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200'
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Sync Mode Banner Card */}
      <div
        className={`p-4 rounded-[24px] border flex items-start gap-3 ${
          isCloudConfigured(settings)
            ? 'bg-emerald-50/90 dark:bg-emerald-950/35 border-emerald-200/80 dark:border-emerald-900/60 text-emerald-950 dark:text-emerald-100'
            : 'bento-card text-slate-800 dark:text-slate-100'
        }`}
      >
        <div
          className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
            isCloudConfigured(settings)
              ? 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-600 dark:text-emerald-300'
              : 'bg-orange-50 dark:bg-orange-950/50 text-[#FF4D00]'
          }`}
        >
          {isCloudConfigured(settings) ? <Cloud className="w-5 h-5" /> : <HardDrive className="w-5 h-5" />}
        </div>
        <div className="text-xs sm:text-sm leading-relaxed">
          {isCloudConfigured(settings) ? (
            <>
              <strong className="block font-extrabold">الموقع متزامن سحابياً عبر Supabase</strong>
              كل منتجاتك وصورك وحالة النشر محفوظة تلقائياً ويمكنك فتحها من الهاتف أو الكمبيوتر في أي وقت.
            </>
          ) : (
            <>
              <strong className="block font-extrabold">الوضع الحالي: تخزين محلي على هذا الجهاز</strong>
              البيانات محفوظة على هذا المتصفح فقط. لمزامنة منتجاتك بين هاتفك والكمبيوتر، أدخل بيانات{' '}
              <span className="font-bold">Supabase</span> بالأسفل.
            </>
          )}
        </div>
      </div>

      {/* Group 1: المظهر (Modeled directly after Screenshot 15) */}
      <div className="space-y-1.5">
        <div className="text-xs font-bold text-slate-400 dark:text-slate-500 px-2">المظهر</div>
        <div className="bento-card rounded-[24px] p-3.5 sm:p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-orange-50 dark:bg-orange-950/50 text-[#FF4D00] flex items-center justify-center shrink-0">
              {theme === 'dark' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </div>
            <span className="text-sm font-extrabold text-slate-900 dark:text-white">الوضع</span>
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-[#F3F4F6] dark:bg-[#21252d]">
            <button
              type="button"
              onClick={() => onChangeTheme('light')}
              className={`px-4 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
                theme === 'light'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
              }`}
            >
              فاتح
            </button>
            <button
              type="button"
              onClick={() => onChangeTheme('dark')}
              className={`px-4 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
                theme === 'dark'
                  ? 'bg-[#171a21] text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
              }`}
            >
              ليلي
            </button>
          </div>
        </div>
      </div>

      {/* Group 2: المساحة الشخصية */}
      <div className="space-y-1.5">
        <div className="text-xs font-bold text-slate-400 dark:text-slate-500 px-2">المساحة الشخصية</div>
        <div className="bento-card rounded-[24px] p-4 space-y-2.5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Store className="w-4 h-4" />
            </div>
            <label className="text-xs sm:text-sm font-extrabold text-slate-800 dark:text-slate-100">
              اسم المتجر / المساحة
            </label>
          </div>
          <input
            type="text"
            value={workspaceName}
            onChange={(e) => setWorkspaceName(e.target.value)}
            placeholder="مثال: استوديو المنتجات الشخصي"
            className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#F6F7F9] dark:bg-[#21252d] focus:bg-white dark:focus:bg-[#1c2029] px-3.5 py-2.5 text-base sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FF4D00] transition-colors"
          />
        </div>
      </div>

      {/* Group 3: المزامنة السحابية */}
      <div className="space-y-1.5">
        <div className="text-xs font-bold text-slate-400 dark:text-slate-500 px-2">المزامنة السحابية (Supabase)</div>
        <div className="bento-card rounded-[24px] p-4 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">بيانات الاتصال</h3>
            {isCloudConfigured(settings) && (
              <button
                type="button"
                onClick={handleDisconnectCloud}
                className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 dark:text-rose-400 hover:underline"
              >
                <CloudOff className="w-3.5 h-3.5" />
                فصل السحابة
              </button>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
              Supabase Project URL
            </label>
            <input
              type="url"
              dir="ltr"
              value={supabaseUrl}
              onChange={(e) => setSupabaseUrl(e.target.value)}
              placeholder="https://xxxxxxxxxxxx.supabase.co"
              className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#F6F7F9] dark:bg-[#21252d] focus:bg-white dark:focus:bg-[#1c2029] px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FF4D00]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
              Supabase Anon / Public Key
            </label>
            <input
              type="text"
              dir="ltr"
              value={supabaseAnonKey}
              onChange={(e) => setSupabaseAnonKey(e.target.value)}
              placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
              className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#F6F7F9] dark:bg-[#21252d] focus:bg-white dark:focus:bg-[#1c2029] px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FF4D00]"
            />
          </div>

          {/* Signature Orange Toggle Switch */}
          <div className="flex items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <Lock className="w-4 h-4" />
              </div>
              <span className="text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200">
                قفل الموقع بتسجيل دخول شخصي
              </span>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={requireAuth}
              disabled={!cloudActive}
              onClick={() => setRequireAuth((prev) => !prev)}
              className={`relative w-12 h-7 rounded-full transition-colors disabled:opacity-40 shrink-0 ${
                requireAuth ? 'bg-[#FF4D00]' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`absolute top-1 w-5 h-5 rounded-full bg-white shadow-xs transition-all ${
                  requireAuth ? 'right-1' : 'right-6'
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* Group 4: النسخ الاحتياطي */}
      <div className="space-y-1.5">
        <div className="text-xs font-bold text-slate-400 dark:text-slate-500 px-2">
          النسخ الاحتياطي ({productCount.toLocaleString('ar-EG')} منتج حالياً)
        </div>
        <div className="bento-card rounded-[24px] p-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onExportJson}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#F6F7F9] dark:bg-[#21252d] hover:bg-slate-200/70 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors"
            >
              <Download className="w-4 h-4 text-[#FF4D00]" />
              تصدير نسخة احتياطية (JSON)
            </button>

            {!isCloudConfigured(settings) && (
              <>
                <input
                  ref={importInputRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={(e) => void handleImportFile(e)}
                />
                <button
                  type="button"
                  onClick={() => importInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#F6F7F9] dark:bg-[#21252d] hover:bg-slate-200/70 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors"
                >
                  <Upload className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  استيراد ملف JSON
                </button>

                <button
                  type="button"
                  onClick={onResetDemo}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-950/70 text-amber-800 dark:text-amber-300 text-xs font-bold transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                  استعادة المنتجات التجريبية
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Save Row */}
      <div className="flex items-center justify-end gap-2 pt-1">
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-2xl bg-white dark:bg-[#171a21] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-bold hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            إغلاق
          </button>
        )}
        <button
          type="submit"
          disabled={saving}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 sm:py-2.5 rounded-2xl bg-gradient-to-l from-[#FF5500] to-[#F43F00] hover:from-[#EB4E00] hover:to-[#DC3800] text-white text-sm font-extrabold shadow-[0_8px_20px_-6px_rgba(255,77,0,0.45)] transition-all"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'جاري الحفظ...' : 'حفظ الإعدادات'}</span>
        </button>
      </div>
    </form>
  );
}
