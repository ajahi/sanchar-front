import type { LucideIcon } from 'lucide-react';
import { Search } from 'lucide-react';

/** Standard page container. */
export function Page({ children }: { children: React.ReactNode }) {
  return <div className={`page mx-auto max-w-[1280px] space-y-6 px-4 pb-12 pt-8 lg:px-8`}>{children}</div>;
}

export function PageHeader({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 className="text-3xl font-bold">{title}</h1>
        {sub && <p className="mt-1 text-base text-muted">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-3">{children}</div>}
    </div>
  );
}

export function Stat({ label, value, note, icon: Icon }: { label: string; value: string | number; note?: string; icon?: LucideIcon }) {
  return (
    <div className="card p-4 sm:p-5">
      <div className="flex justify-between gap-2 text-muted"><span className="text-xs font-semibold uppercase tracking-wide">{label}</span>{Icon && <Icon size={18} className="shrink-0" />}</div>
      <b className="mt-2 block whitespace-nowrap font-display text-2xl">{value}</b>
      {note && <span className="text-xs text-muted">{note}</span>}
    </div>
  );
}

const PILL = { good: 'text-good', warn: 'text-warn', bad: 'text-bad', muted: 'text-muted' };
export function Pill({ tone = 'muted', children }: { tone?: keyof typeof PILL; children: React.ReactNode }) {
  return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-current/10 px-3 py-1 text-xs font-semibold ${PILL[tone]}`}><i className="size-1.5 rounded-full bg-current" />{children}</span>;
}

const FACES = ['from-[#ff9a4a] to-[#cc3316]', 'from-[#ec4b83] to-[#b3154f]', 'from-[#3d8f66] to-[#11643d]', 'from-[#4b679c] to-[#1a2b4c]', 'from-[#d98a1c] to-[#92500a]'];
/** Initials on a colour that stays the same for the same name. */
export function Avatar({ name, className = 'size-11 text-sm' }: { name: string; className?: string }) {
  const hue = [...name].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % FACES.length;
  return <span aria-hidden className={`grid shrink-0 place-items-center rounded-full bg-gradient-to-br font-bold text-white shadow-sm ${FACES[hue]} ${className}`}>{name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</span>;
}

export { Tabs, type Tab } from './Tabs';

export function SearchInput(props: React.ComponentProps<'input'>) {
  return (
    <label className="relative block w-full">
      <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
      <input aria-label={props.placeholder} {...props} className="input pl-10" />
    </label>
  );
}

export function Empty({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-sm px-6 py-12 text-center">
      <span className="mx-auto grid size-14 place-items-center rounded-3xl bg-tint text-accent"><Icon size={20} /></span>
      <p className="mt-4 text-base font-semibold">{title}</p>
      {children && <p className="mt-1 text-sm text-muted">{children}</p>}
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5 text-sm font-medium">
      <span className="text-muted">{label}</span>
      {children}
      {hint && <span className="block text-xs font-normal text-muted">{hint}</span>}
    </label>
  );
}

/** Something failed: say why, and offer the way out. */
export function Problem({ text, onRetry }: { text: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="card flex flex-wrap items-center justify-between gap-3 border-bad/40 p-4 text-sm font-semibold text-bad">
      {text}
      {onRetry && <button className="btn text-ink" onClick={onRetry}>Try again</button>}
    </div>
  );
}
