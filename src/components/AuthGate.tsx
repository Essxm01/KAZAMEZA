import { Loader2, Settings } from 'lucide-react';
import { useState } from 'react';
import { signInTeamMember } from '../services/storage';
import type { CloudSettings } from '../types';
import { BrandLogo } from './BrandLogo';

interface AuthGateProps {
  settings: CloudSettings;
  onSuccess: () => void;
  onOpenSettings: () => void;
}

export function AuthGate({ settings, onSuccess, onOpenSettings }: AuthGateProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await signInTeamMember(settings, email.trim(), password);
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل تسجيل الدخول.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white dark:bg-[#0e1015] flex flex-col justify-between p-6">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={onOpenSettings}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 text-xs font-bold hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors"
        >
          <Settings className="w-4 h-4" />
          <span>إعدادات الاتصال</span>
        </button>
      </div>

      <div className="w-full max-w-sm mx-auto space-y-8 my-auto">
        <div className="text-center space-y-4">
          <div className="w-20 h-20 mx-auto rounded-[24px] bg-gradient-to-br from-[#FF5E00] to-[#EE3B00] text-white flex items-center justify-center shadow-[0_14px_30px_-6px_rgba(255,77,0,0.45)]">
            <BrandLogo className="w-11 h-11" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-2xl font-black text-slate-900 dark:text-white">أهلاً بعودتك</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              سجل دخولك للوصول إلى {settings.workspaceName}
            </p>
          </div>
        </div>

        {error && (
          <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-bold text-center">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1.5">
              البريد الإلكتروني
            </label>
            <input
              type="email"
              required
              dir="ltr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#F5F6F8] dark:bg-[#171a21] px-4 py-3 text-base sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FF4D00] focus:bg-white dark:focus:bg-[#1c2029] transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1.5">
              كلمة المرور
            </label>
            <input
              type="password"
              required
              dir="ltr"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#F5F6F8] dark:bg-[#171a21] px-4 py-3 text-base sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FF4D00] focus:bg-white dark:focus:bg-[#1c2029] transition-colors"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-2 py-3.5 rounded-2xl bg-gradient-to-l from-[#FF5500] to-[#F43F00] hover:from-[#EB4E00] hover:to-[#DC3800] disabled:opacity-60 text-white text-sm font-extrabold flex items-center justify-center gap-2 shadow-[0_10px_24px_-6px_rgba(255,77,0,0.45)] transition-all active:scale-[0.99]"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{loading ? 'جاري الدخول...' : 'دخول إلى مساحتي'}</span>
          </button>
        </form>
      </div>

      <div className="h-6" />
    </div>
  );
}
