'use client';

import { ImagePlus, Pencil, Plus } from 'lucide-react';
import type { ShopMedia } from '../api';
import { Modal } from './Modal';

// Every photo the bot can send, with all its tags. The pencil opens the tag editor, Upload adds new ones.
export function ShopPhotosModal({
  open, photos, onClose, onUpload, onEdit,
}: { open: boolean; photos: ShopMedia[]; onClose: () => void; onUpload: () => void; onEdit: (m: ShopMedia) => void }) {
  return (
    <Modal open={open} onClose={onClose} title={`Shop photos (${photos.length})`} icon={ImagePlus} size="xl">
      <div className="space-y-3 overflow-y-auto p-4 text-sm">
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-[#6B5D4F]">When a customer asks about one of these, the bot sends the photo whose name and tags match. Tap the pencil to change them.</p>
          <button className="matchbox-button-primary flex shrink-0 cursor-pointer items-center gap-1 px-3 py-1.5 text-xs font-semibold" onClick={onUpload}>
            <Plus className="h-3 w-3" />
            Upload
          </button>
        </div>
        {photos.length === 0 && <p className="rounded-xl bg-[#F1E6CC]/60 p-3 text-xs">No photos yet. Press Upload to add some.</p>}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photos.map((m) => (
            <div key={m.id} className="flex flex-col overflow-hidden rounded-xl border border-[#E6D9BF] bg-[#FFFBF2]">
              <div className="relative aspect-square">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={m.url} alt={m.title ?? 'shop photo'} referrerPolicy="no-referrer" className={`h-full w-full object-cover ${m.in_stock ? '' : 'opacity-50 grayscale'}`} />
                {!m.in_stock && <span className="absolute inset-x-0 top-1/2 -translate-y-1/2 bg-[#B8251B] text-center text-[10px] font-bold text-white">SOLD OUT</span>}
              </div>
              <div className="flex flex-1 flex-col gap-1.5 p-2">
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate text-xs font-semibold" title={m.title ?? ''}>{m.title || 'No name'}</span>
                  <button className="shrink-0 cursor-pointer text-[#6B5D4F] hover:text-[#CC3316]" aria-label="Edit name and tags" title="Edit name and tags" onClick={() => onEdit(m)}>
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="flex flex-wrap gap-1">
                  {m.tags?.length ? m.tags.map((t) => <span key={t} className="rounded-full bg-[#F1E6CC] px-2 py-0.5 text-[10px]">{t}</span>) : <span className="text-[10px] italic text-[#6B5D4F]">no tags yet</span>}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </Modal>
  );
}
