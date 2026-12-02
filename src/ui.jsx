import { X } from 'lucide-react';
// Bottom-sheet modal used by every module
export const Modal = ({ title, onClose, children }) => (
  <div className="fixed inset-0 z-50 flex items-end bg-black/40 anim-fade" onClick={onClose}>
    <div className="max-h-[90vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 pb-8 anim-up" onClick={e => e.stopPropagation()}>
      <div className="mb-4 flex items-center justify-between"><h3 className="text-lg font-semibold">{title}</h3><button aria-label="Close" onClick={onClose}><X size={20} /></button></div>
      {children}
    </div>
  </div>
);
export const Empty = ({ t }) => <p className="py-10 text-center text-sm text-gray-400">{t}</p>;
export const Head = ({ title, action }) => <div className="mb-4 flex items-center justify-between"><h1 className="text-2xl font-bold">{title}</h1>{action}</div>;
