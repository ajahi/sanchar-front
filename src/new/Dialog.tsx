'use client';

import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

/** Native modal: render it to open, stop rendering it in onClose. Focus trap and Esc come from <dialog>. */
export function Dialog({ title, wide, onClose, children }: { title: string; wide?: boolean; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!ref.current!.open) ref.current!.showModal();
  }, []);
  return (
    <dialog ref={ref} onClose={(e) => e.target === e.currentTarget && onClose()} aria-label={title} className={`m-auto max-h-[85dvh] w-[calc(100vw-2rem)] animate-pop overflow-y-auto rounded-3xl border bg-surface p-6 text-sm text-ink shadow-xl backdrop:bg-black/45 ${wide ? 'max-w-3xl' : 'max-w-lg'}`}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">{title}</h2>
        <button type="button" aria-label="Close" className="icon-btn" onClick={() => ref.current!.close()}><X size={18} /></button>
      </div>
      {children}
    </dialog>
  );
}
