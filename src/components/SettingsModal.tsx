import { X } from 'lucide-react';
import { useEffect } from 'react';
import { SettingsContent, type SettingsContentProps } from './SettingsContent';

type SettingsModalProps = Omit<SettingsContentProps, 'onClose'> & {
  onClose: () => void;
};

export function SettingsModal(props: SettingsModalProps) {
  const { onClose } = props;

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="إعدادات مساحتك الشخصية"
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) props.onClose();
      }}
    >
      <div className="bg-[#F3F4F6] w-full h-[94vh] sm:h-auto sm:max-w-2xl rounded-t-[28px] sm:rounded-[28px] shadow-2xl border-0 sm:border sm:border-black/5 overflow-hidden sm:my-auto sm:max-h-[92vh] flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200/70 bg-white flex items-center justify-between">
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
            إعدادات مساحتك الشخصية
          </h2>
          <button
            type="button"
            onClick={props.onClose}
            aria-label="إغلاق"
            className="p-2 rounded-2xl bg-[#F3F4F6] hover:bg-slate-200 text-slate-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto custom-scrollbar flex-1">
          <SettingsContent {...props} onClose={props.onClose} />
        </div>
      </div>
    </div>
  );
}
