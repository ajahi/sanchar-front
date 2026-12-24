'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import type { LucideIcon } from 'lucide-react';

export type Tab = { label: string; icon?: LucideIcon; count?: number | string };

/** Segmented control whose highlight slides to the chosen tab, also when tabs wrap onto a second row. */
export function Tabs({ tabs, value, onChange }: { tabs: readonly Tab[]; value: string; onChange: (v: string) => void }) {
  const bar = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<React.CSSProperties>();

  useLayoutEffect(() => {
    const measure = () => {
      const el = bar.current?.querySelector<HTMLElement>('[aria-pressed=true]');
      if (el) setPill({ transform: `translate(${el.offsetLeft}px, ${el.offsetTop}px)`, width: el.offsetWidth, height: el.offsetHeight });
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(bar.current!);
    return () => watch.disconnect();
  }, [value]);

  return (
    <div ref={bar} className="card relative inline-flex max-w-full flex-wrap gap-1 p-1">
      {pill && <span aria-hidden style={pill} className="grad absolute left-0 top-0 rounded-xl transition-[transform,width,height] duration-300 ease-out" />}
      {tabs.map(({ label, icon: Icon, count }) => (
        <button key={label} aria-pressed={value === label} onClick={() => onChange(label)}
          className={`relative flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors duration-300 ${value === label ? `text-white ${pill ? '' : 'grad'}` : 'text-muted hover:text-ink'}`}>
          {Icon && <Icon size={16} />}{label}{count !== undefined && <span className="opacity-75">{count}</span>}
        </button>
      ))}
    </div>
  );
}
