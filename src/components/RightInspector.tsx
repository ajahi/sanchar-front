import React from 'react';
import { ChatMessage, ConversationThread } from '../types';
import { ShopMediaPanel } from './ShopMediaPanel';
import { Globe } from 'lucide-react';

interface RightInspectorProps {
  activeThread: ConversationThread | null;
  defaultLanguage: 'nepali' | 'nepglish' | 'english';
  onChangeLanguage: (lang: 'nepali' | 'nepglish' | 'english') => void;
  onMediaSent: (msg: ChatMessage) => void;
}

export const RightInspector: React.FC<RightInspectorProps> = ({
  activeThread,
  defaultLanguage,
  onChangeLanguage,
  onMediaSent,
}) => {
  return (
    <aside tabIndex={0} aria-label="Customer details" className="border-l-4 border-black flex flex-col p-3 gap-3 bg-[#F0E4D4] overflow-y-auto select-none h-full">
      {activeThread?.leadPhone && (
        <div className="matchbox-border p-3 bg-emerald-100 border-emerald-700">
          <div className="flex items-center justify-between border-b-2 border-black pb-1.5 mb-2">
            <h3 className="serif-heading text-base tracking-tight text-[#1A2B4C]">Sales Lead</h3>
            <span className="text-[9px] font-mono font-bold bg-emerald-700 text-white px-1 border border-black">
              {activeThread.leadOrder ? `ORDER · ${(activeThread.leadStatus ?? 'new').toUpperCase()}` : 'NUMBER SHARED'}
            </span>
          </div>
          <p className="text-[9px] font-bold font-mono text-[#1A1A1A]/60 uppercase">
            {activeThread.customerName} · {activeThread.channel}
          </p>
          <div className="flex items-center justify-between gap-2 mt-1">
            <a
              href={`tel:${activeThread.leadPhone}`}
              className="text-lg font-bold font-mono text-[#1A2B4C] underline select-text"
            >
              {activeThread.leadPhone}
            </a>
            <button
              type="button"
              onClick={() => navigator.clipboard?.writeText(activeThread.leadPhone!)}
              className="text-[9px] font-bold underline cursor-pointer text-[#B8251B] hover:text-black font-mono"
            >
              COPY
            </button>
          </div>
          {activeThread.leadOrder && (
            <dl className="mt-2 pt-1.5 border-t border-black/30 text-[11px] font-mono grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5 select-text">
              <dt className="font-bold text-[#1A1A1A]/60">NAME</dt>
              <dd className="break-words">{activeThread.leadOrder.name}</dd>
              <dt className="font-bold text-[#1A1A1A]/60">ADDRESS</dt>
              <dd className="break-words">{activeThread.leadOrder.address}</dd>
              <dt className="font-bold text-[#1A1A1A]/60">ORDER</dt>
              <dd className="break-words font-bold">{activeThread.leadOrder.items}</dd>
            </dl>
          )}
        </div>
      )}

      {activeThread?.adTitle && (
        <div className="matchbox-border p-3 bg-white">
          <p className="text-[9px] font-bold font-mono text-[#1A1A1A]/60 uppercase">{activeThread.adKind === 'ref' ? 'CAME FROM LINK' : 'CAME FROM AD'}</p>
          <p className="text-xs font-bold font-mono text-[#1A2B4C] break-words">{activeThread.adTitle}</p>
          {activeThread.adCode && (
            <p className="text-[10px] font-mono mt-0.5 break-all">
              Reference code: <span className="select-all font-bold">{activeThread.adCode}</span>
            </p>
          )}
          <p className="text-[10px] font-mono mt-0.5">
            {activeThread.campaignName ? (
              <span className="text-emerald-800">● campaign: {activeThread.campaignName}</span>
            ) : (
              <span className="text-[#B8251B]">○ not mapped to a campaign</span>
            )}
          </p>
        </div>
      )}

      <ShopMediaPanel activeThread={activeThread} onSent={onMediaSent} />

      {/* Language & Localisation Settings */}
      <div className="matchbox-border p-2.5 bg-white font-mono">
        <p className="text-[9px] font-bold text-[#1A1A1A]/70 uppercase flex items-center gap-1 mb-1 font-serif">
          <Globe className="w-3 h-3 text-[#1A2B4C]" />
          PRIMARY NLP DIALECT
        </p>
        <div className="grid grid-cols-3 gap-1 text-[9px] font-bold uppercase text-center">
          <button
            onClick={() => onChangeLanguage('nepglish')}
            className={`py-1 border border-black cursor-pointer transition-colors ${
              defaultLanguage === 'nepglish'
                ? 'bg-[#B8251B] text-white'
                : 'bg-[#FAF3E0] hover:bg-white text-black'
            }`}
          >
            Nepglish
          </button>
          <button
            onClick={() => onChangeLanguage('nepali')}
            className={`py-1 border border-black cursor-pointer transition-colors ${
              defaultLanguage === 'nepali'
                ? 'bg-[#B8251B] text-white'
                : 'bg-[#FAF3E0] hover:bg-white text-black'
            }`}
          >
            नेपाली
          </button>
          <button
            onClick={() => onChangeLanguage('english')}
            className={`py-1 border border-black cursor-pointer transition-colors ${
              defaultLanguage === 'english'
                ? 'bg-[#B8251B] text-white'
                : 'bg-[#FAF3E0] hover:bg-white text-black'
            }`}
          >
            English
          </button>
        </div>
      </div>


      {/* Active Channels Stamp Box */}
      <div className="mt-auto p-3 border-4 border-black text-center indigo-text bg-white shadow-[4px_4px_0px_#1A2B4C]">
        <p className="text-xs font-bold tracking-wider font-serif">
          ACTIVE CHANNELS
        </p>
        <div className="flex justify-center gap-3 mt-2">
          {/* Facebook */}
          <div
            className="w-7 h-7 border-2 border-black flex items-center justify-center font-bold text-xs bg-[#1A2B4C] text-white shadow-[1px_1px_0px_black]"
            title="Facebook Messenger (Page Connected)"
          >
            f
          </div>
          {/* Instagram */}
          <div
            className="w-7 h-7 border-2 border-black flex items-center justify-center font-bold text-xs italic bg-[#B8251B] text-white shadow-[1px_1px_0px_black]"
            title="Instagram Direct (Professional Connected)"
          >
            i
          </div>
          {/* WhatsApp */}
          <div
            className="w-7 h-7 border-2 border-black flex items-center justify-center font-bold text-xs bg-emerald-800 text-white shadow-[1px_1px_0px_black]"
            title="WhatsApp Cloud API (WABA Connected)"
          >
            w
          </div>
        </div>
        <p className="text-[9px] font-mono text-emerald-800 font-bold mt-1.5">
          ● Meta Webhooks 200 OK
        </p>
      </div>
    </aside>
  );
};
