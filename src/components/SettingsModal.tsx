import {
  Cloud,
  CloudOff,
  Download,
  HardDrive,
  Lock,
  RotateCcw,
  Save,
  Upload,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { isCloudConfigured } from '../services/storage';
import type { CloudSettings } from '../types';

interface SettingsModalProps {
  settings: CloudSettings;
  productCount: number;
  onClose: () => void;
  onSaveSettings: (next: CloudSettings) => Promise<void>;
  onExportJson: () => void;
  onImportJson: (jsonText: string) => void;
  onResetDemo: () => void;
}

export function SettingsModal({
  settings,
  productCount,
  onClose,
  onSaveSettings,
  onExportJson,
  onImportJson,
  onResetDemo,
}: SettingsModalProps) {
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
    <div
      role="dialog"
      aria-modal="true"
      aria-label="إعدادات مساحتك الشخصية والمزامنة"
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-0 sm:p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#F4F6F9] w-full h-full sm:h-auto sm:max-w-2xl sm:rounded-3xl shadow-2xl border-0 sm:border sm:border-slate-200/80 overflow-hidden sm:my-auto sm:max-h-[92vh] flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200/80 bg-white flex items-center justify-between">
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900">إعدادات مساحتك الشخصية</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-2 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-4 sm:p-5 overflow-y-auto custom-scrollbar space-y-4 flex-1">
          {message && (
            <div
              className={`p-3.5 rounded-2xl text-sm font-semibold border ${
                message.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {message.text}
            </div>
          )}

          {/* Mode Banner */}
          <div
            className={`p-4 rounded-3xl border flex items-start gap-3 ${
              isCloudConfigured(settings)
                ? 'bg-emerald-50/90 border-emerald-200 text-emerald-950'
                : 'bg-white border-slate-200 text-slate-800'
            }`}
          >
            {isCloudConfigured(settings) ? (
              <Cloud className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <HardDrive className="w-6 h-6 text-slate-700 shrink-0 mt-0.5" />
            )}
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

          {/* Workspace Name */}
          <div className="bento-card p-4 rounded-3xl space-y-2">
            <label className="block text-xs font-extrabold text-slate-700">اسم المتجر / المساحة الشخصية</label>
            <input
              type="text"
              value={workspaceName}
              onChange={(e) => setWorkspaceName(e.target.value)}
              placeholder="مثال: استوديو المنتجات الشخصي"
              className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 focus:bg-white px-3.5 py-2.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          {/* Supabase Fields */}
          <div className="bento-card space-y-3 p-4 rounded-3xl">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-slate-900">إعدادات المزامنة السحابية (Supabase)</h3>
              {isCloudConfigured(settings) && (
                <button
                  type="button"
                  onClick={handleDisconnectCloud}
                  className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 hover:text-rose-700"
                >
                  <CloudOff className="w-3.5 h-3.5" />
                  فصل السحابة
                </button>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Supabase Project URL</label>
              <input
                type="url"
                dir="ltr"
                value={supabaseUrl}
                onChange={(e) => setSupabaseUrl(e.target.value)}
                placeholder="https://xxxxxxxxxxxx.supabase.co"
                className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 focus:bg-white px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Supabase Anon / Public Key
              </label>
              <input
                type="text"
                dir="ltr"
                value={supabaseAnonKey}
                onChange={(e) => setSupabaseAnonKey(e.target.value)}
                placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 focus:bg-white px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            <label className="flex items-center gap-2.5 pt-1 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={requireAuth}
                disabled={!cloudActive}
                onChange={(e) => setRequireAuth(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
              />
              <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-slate-500" />
                قفل الموقع بتسجيل دخول شخصي (Email / Password عبر Supabase Auth)
              </span>
            </label>
          </div>

          {/* Local Backup & Demo Tools */}
          <div className="bento-card space-y-3 p-4 rounded-3xl">
            <h3 className="text-sm font-extrabold text-slate-900">
              النسخ الاحتياطي ({productCount.toLocaleString('ar-EG')} منتج حالياً)
            </h3>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onExportJson}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-slate-100 text-slate-700 text-xs font-bold"
              >
                <Download className="w-4 h-4" />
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
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-slate-100 text-slate-700 text-xs font-bold"
                  >
                    <Upload className="w-4 h-4" />
                    استيراد ملف JSON
                  </button>

                  <button
                    type="button"
                    onClick={onResetDemo}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-bold"
                  >
                    <RotateCcw className="w-4 h-4" />
                    استعادة المنتجات التجريبية
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-2xl border border-slate-200 bg-white text-slate-700 text-sm font-bold hover:bg-slate-100"
            >
              إغلاق
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-extrabold"
            >
              <Save className="w-4 h-4" />
              {saving ? 'جاري الحفظ...' : 'حفظ الإعدادات'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
