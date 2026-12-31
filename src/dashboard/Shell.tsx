'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  AudioLines, Bot, BotOff, ChevronLeft, LayoutDashboard, LogOut, Megaphone, Menu,
  MessageSquare, Moon, Plug,
  Settings, ShoppingCart, Store, Sun, UserCog, Users, X,
} from 'lucide-react';
import { countNewChats, getMe, getMyTenant, logout, setKnowledgeAi } from '../api';
import { Loader } from '../components/Loader';
import { SancharLogo } from '../components/SancharLogo';
import { Dialog } from './Dialog';
import { message } from './lib';
import { OwnerEmailForm } from './OwnerEmailForm';
import { PhoneDialog } from './PhoneDialog';
import { Page, Problem } from './ui';

// Daily work first, then setup; a thin line separates them in the menu. Agents only get the work, and the shop's images.
const WORK = [
  ['/dashboard', 'Dashboard', LayoutDashboard],
  ['/conversations', 'Conversations', MessageSquare],
  ['/orders', 'Orders', ShoppingCart],
  ['/customers', 'Customers', Users],
  ['/broadcasts', 'One-way Broadcasts', Megaphone],
] as const;
const SETUP = [
  ['/shop', 'Shop Info', Store],
  ['/voice', 'Voice', AudioLines],
  ['/staff', 'Staff', UserCog],
  ['/channels', 'Channels', Plug],
  ['/settings', 'Settings', Settings],
] as const;
const QUICK = [...WORK.slice(0, 3), SETUP[0]]; // bottom bar on phones

/** needsEmail: an owner who signed up with Instagram and has not added an email yet. */
type Session = { shop: string; name: string; email: string; canManage: boolean; needsEmail: boolean };
/** The AI on/off button: classes for the button, then for its words. One state, wherever it is shown. */
type AiSwitch = (look: string, label?: string) => React.ReactNode;
const SessionContext = createContext<(Session & { aiSwitch: AiSwitch; emailAdded: () => void }) | null>(null);
/** Who is signed in. Pages only render once this is known. */
export const useSession = () => useContext(SessionContext)!;

/** For pages an agent has no menu item for. The API refuses them too. */
export function AdminsOnly({ children }: { children: React.ReactNode }) {
  return useSession().canManage ? children : <Page><Problem text="Only the shop's owner and admins can open this page." /></Page>;
}

async function signOut() {
  sessionStorage.removeItem('phone-later');
  sessionStorage.removeItem('email-later');
  await logout().catch(() => undefined);
  window.location.assign('/login');
}

function toggleTheme() {
  const root = document.documentElement;
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
  const apply = () => { root.dataset.theme = next; };
  if (document.startViewTransition) document.startViewTransition(apply); else apply();
  try { localStorage.setItem('theme', next); } catch {}
}

function toggleSide() {
  const { dataset } = document.documentElement;
  if (dataset.side) delete dataset.side; else dataset.side = 'mini';
  try { localStorage.setItem('side', dataset.side ?? ''); } catch {}
}

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false); // mobile: drawer
  const [session, setSession] = useState<Session | null>(null);
  const [askPhone, setAskPhone] = useState(false);
  const [emailLater, setEmailLater] = useState(false);
  const emailAdded = useCallback(() => setSession((s) => s && { ...s, needsEmail: false }), []);
  const [error, setError] = useState('');
  const [ai, setAi] = useState<boolean | null>(null); // null = not known yet
  const [newChats, setNewChats] = useState(0); // started today
  const [switching, setSwitching] = useState(false);
  const [aiError, setAiError] = useState('');
  const setup = session?.canManage ? SETUP : SETUP.slice(0, 1);

  // A dead session (401) is handled by the fetch watcher in api.ts, which goes to /login.
  function start() {
    setError('');
    Promise.all([getMyTenant(), getMe()]).then(([tenant, me]) => {
      const canManage = me.roles.some((r) => r === 'owner' || r === 'admin');
      setSession({ shop: tenant.name, name: me.name, email: me.email, canManage, needsEmail: me.needs_email });
      setEmailLater(!!sessionStorage.getItem('email-later'));
      setAi(tenant.ai_auto_reply);
      setAskPhone(canManage && !tenant.owner_phone && !sessionStorage.getItem('phone-later'));
    }).catch(async (e) => {
      // The platform's super admin has no shop, so no dashboard either.
      if ((await getMe().catch(() => null))?.roles.includes('super_admin')) return window.location.replace('/admin');
      setError(message(e) === 'Not authenticated' ? 'Could not reach Sanchar.' : message(e));
    });
  }
  useEffect(() => {
    sessionStorage.removeItem('ig-started'); // signed in: /login must not read an old Instagram attempt as a failed one
    start();
  }, []);
  // Someone else, or Sanchar support, may switch it too.
  useEffect(() => {
    if (!session || switching) return;
    let current = true;
    const look = () => { getMyTenant().then((t) => current && setAi(t.ai_auto_reply)).catch(() => undefined); };
    const t = setInterval(look, 30_000);
    window.addEventListener('focus', look);
    return () => { current = false; clearInterval(t); window.removeEventListener('focus', look); };
  }, [session, switching]);

  useEffect(() => {
    if (!session) return;
    let current = true;
    const look = () => { countNewChats().then((n) => current && setNewChats(n)).catch(() => undefined); };
    look();
    const t = setInterval(look, 30_000);
    window.addEventListener('focus', look);
    return () => { current = false; clearInterval(t); window.removeEventListener('focus', look); };
  }, [session]);

  const later = () => { sessionStorage.setItem('email-later', '1'); setEmailLater(true); };

  async function switchAi() {
    setSwitching(true);
    setAiError('');
    try { setAi((await setKnowledgeAi(!ai)).ai_enabled); } catch (e) { setAiError(message(e)); }
    setSwitching(false);
  }
  /** Shows whether the bot answers, on every page. Only the owner and admins can switch it. */
  const aiSwitch: AiSwitch = (look, label = '') => ai !== null && (
    <button role="switch" aria-checked={ai} aria-label="AI chat" disabled={switching || !session?.canManage} onClick={switchAi}
      title={`AI chat is ${ai ? 'on: the bot answers customers. It waits 10 minutes after you reply yourself.' : 'off: you answer every customer yourself.'}${session?.canManage ? '' : ' Only the owner and admins can switch it.'}`}
      className={`group flex shrink-0 items-center text-left text-sm transition duration-300 enabled:hover:bg-wash disabled:cursor-default ${look}`}>
      <span className={`grid size-9 shrink-0 place-items-center rounded-xl transition duration-300 ${ai ? 'bg-[#11643d] text-white' : 'bg-wash text-bad'}`}>{ai ? <Bot size={18} /> : <BotOff size={18} />}</span>
      <span className={`flex-1 font-semibold ${ai ? 'text-good' : 'text-bad'} ${label}`}>AI chat {ai ? 'on' : 'off'}</span>
      {session?.canManage && <span aria-hidden className={`h-5 w-9 shrink-0 rounded-full p-0.5 transition-colors duration-300 ${ai ? 'bg-[#11643d]' : 'bg-muted/40'} ${switching ? 'animate-pulse' : ''}`}><i className={`block size-4 rounded-full bg-white shadow transition-transform duration-300 ${ai ? 'translate-x-4' : ''}`} /></span>}
    </button>
  );

  /** Chats that started today, beside Conversations. */
  const badge = (href: string, look: string) => href === '/conversations' && newChats > 0 && (
    <span title="New chats today" className={`grid h-5 min-w-5 place-items-center rounded-full bg-[#cc3316] px-1.5 text-xs font-bold leading-none text-white ${look}`}>
      {newChats > 99 ? '99+' : newChats}<span className="sr-only"> new chats today</span>
    </span>
  );

  const item = ([href, label, Icon]: (typeof WORK | typeof SETUP)[number]) => {
    const name = href === '/shop' && session && !session.canManage ? 'Shop Images' : label;
    const active = path === href;
    return (
      <Link
        key={href}
        href={href}
        title={name}
        aria-current={active ? 'page' : undefined}
        onClick={() => setOpen(false)}
        className={`group relative flex min-w-0 shrink-0 items-center gap-3 rounded-2xl px-2.5 py-1 text-sm transition duration-500
          ${active ? 'bg-tint font-semibold text-ink before:absolute before:left-0 before:h-7 before:w-1 before:rounded-full before:bg-accent' : 'font-medium text-muted hover:bg-wash hover:text-ink'}`}
      >
        <span className={`grid size-9 shrink-0 place-items-center rounded-xl transition duration-500 group-hover:scale-105 ${active ? 'grad' : 'bg-wash group-hover:bg-tint'}`}>
          <Icon size={18} />
        </span>
        <span className="mini:sr-only">{name}{(href === '/broadcasts' || href === '/settings') && <small className="block text-xs font-normal text-muted">Coming soon</small>}</span>
        {badge(href, 'ml-auto mini:absolute mini:right-0 mini:top-0')}
      </Link>
    );
  };

  return (
    <div className="relative isolate flex h-dvh overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute -left-20 -top-20 h-72 w-2/5 animate-[drift_18s_ease-in-out_infinite] rounded-full bg-[#cc3316]/10 blur-[120px]" />
        <div className="absolute -bottom-20 -right-20 h-72 w-2/5 animate-[drift_22s_ease-in-out_infinite] rounded-full bg-[#d81b60]/10 blur-[120px]" />
        <div className="absolute -top-24 right-0 h-72 w-1/3 animate-[drift_26s_ease-in-out_infinite] rounded-full bg-[#ffb627]/25 blur-[120px] dark:bg-[#ffb627]/5" />
      </div>

      {open && <button aria-label="Close menu" className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setOpen(false)} />}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[272px] flex-col border-r bg-surface transition-[width,transform] duration-200 lg:static lg:bg-sidebar
          ${open ? '' : 'max-lg:invisible max-lg:-translate-x-full'} mini:w-[80px]`}
      >
        <div className="flex h-20 shrink-0 items-center gap-2.5 px-5">
          <SancharLogo className="size-9 shrink-0" />
          <span className={`font-display text-2xl font-bold tracking-tight mini:sr-only`}>Sanchar</span>
          <button aria-label="Close menu" className="ml-auto p-2 lg:hidden" onClick={() => setOpen(false)}><X size={20} /></button>
        </div>

        <nav aria-label="Main" className="flex min-h-0 flex-1 flex-col gap-1 px-3">
          {/* Dashboard and the fold arrow stay put; only the rest scrolls. Folded, the arrow sits beside Dashboard on the menu's edge. */}
          <div className="relative grid shrink-0 grid-cols-[1fr_auto] items-center gap-1 max-lg:grid-cols-1 mini:grid-cols-1">
            {item(WORK[0])}
            <button onClick={toggleSide} title="Fold or unfold the menu" className="hidden size-8 place-items-center rounded-lg text-muted transition duration-300 hover:bg-tint hover:text-ink lg:grid mini:absolute mini:-right-6 mini:z-10 mini:size-6 mini:rounded-full mini:border mini:bg-surface mini:shadow-sm">
              <ChevronLeft size={18} className="transition-transform duration-300 mini:size-3.5 mini:rotate-180" />
              <span className="sr-only">Fold or unfold the menu</span>
            </button>
          </div>
          <div className="min-h-0 flex-1 space-y-1 overflow-y-auto overflow-x-hidden [scrollbar-width:thin] mini:[scrollbar-width:none]">
            {WORK.slice(1).map(item)}
            <hr className="mx-2 my-3" />
            {setup.map(item)}
          </div>
        </nav>

        {aiSwitch('mx-3 mt-2 gap-3 rounded-2xl px-2.5 py-1 mini:[&>:last-child]:hidden', 'mini:sr-only')}
        <button onClick={toggleTheme} title="Switch between light and dark" className="group mx-3 mt-1 flex shrink-0 items-center gap-3 rounded-2xl px-2.5 py-1 text-left text-sm font-medium text-muted transition duration-300 hover:bg-wash hover:text-ink">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-wash group-hover:bg-tint"><Moon size={18} className="dark:hidden" /><Sun size={18} className="hidden dark:block" /></span>
          <span className="mini:sr-only"><span className="dark:hidden">Dark mode</span><span className="hidden dark:inline">Light mode</span></span>
        </button>
        <button onClick={signOut} title="Log out" className="group mx-3 mt-1 flex shrink-0 items-center gap-3 rounded-2xl px-2.5 py-1 text-left text-sm font-medium text-muted transition duration-300 hover:bg-wash hover:text-bad">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-wash group-hover:bg-tint"><LogOut size={18} /></span>
          <span className="mini:sr-only">Log out</span>
        </button>
        <div title={session?.shop} className="m-3 mt-2 flex items-center gap-3 rounded-2xl border bg-wash p-3 mini:flex-col mini:gap-2 mini:p-2">
          <span className="grad grid size-9 shrink-0 place-items-center rounded-xl text-sm font-bold">{session?.shop[0]}</span>
          <span className="min-w-0 flex-1 text-sm font-semibold mini:sr-only"><span className="block truncate">{session?.shop ?? 'Loading…'}</span><small className="block truncate font-normal text-muted">{session && `${session.name} · ${session.canManage ? 'Admin' : 'Agent'}`}</small></span>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Phones only: wide screens have everything in the left menu. */}
        <header className="flex h-16 shrink-0 items-center gap-3 border-b bg-wash px-4 lg:hidden">
          <button aria-label="Open menu" className="icon-btn" onClick={() => setOpen(true)}><Menu size={18} /></button>
          <SancharLogo className="size-7 shrink-0" />
          <span className="truncate font-display text-lg font-bold">{session?.shop ?? 'Sanchar'}</span>
          <span className="ml-auto">{aiSwitch('gap-2 rounded-xl', 'max-sm:sr-only')}</span>
        </header>
        {aiError && <p role="alert" className="flex shrink-0 items-center gap-3 border-b bg-surface px-4 py-2 text-sm font-semibold text-bad"><span className="flex-1">AI chat was not switched. {aiError}</span><button aria-label="Dismiss" onClick={() => setAiError('')} className="p-1"><X size={16} /></button></p>}

        <main className="relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
          {session ? <SessionContext value={{ ...session, aiSwitch, emailAdded }}>{children}</SessionContext> : error ? <Page><Problem text={error} onRetry={start} /><button className="btn" onClick={signOut}>Log out</button></Page> : <Loader />}
        </main>

        <nav aria-label="Quick" className="flex shrink-0 border-t bg-surface px-2 pb-[env(safe-area-inset-bottom)] lg:hidden">
          {QUICK.map(([href, name, Icon]) => (
            <Link key={href} href={href} aria-current={path === href ? 'page' : undefined} className={`flex flex-1 flex-col items-center gap-1 py-2 text-xs font-medium ${path === href ? 'text-accent' : 'text-muted'}`}>
              <span className={`relative grid h-7 w-12 place-items-center rounded-full transition duration-500 ${path === href ? 'bg-tint' : ''}`}><Icon size={18} />{badge(href, 'absolute -top-1 left-7')}</span>{name}
            </Link>
          ))}
        </nav>
      </div>

      {askPhone && <PhoneDialog onDone={() => { sessionStorage.setItem('phone-later', '1'); setAskPhone(false); }} />}
      {session?.needsEmail && !emailLater && !askPhone && path !== '/staff' && (
        <Dialog title="Add your email" onClose={later}><OwnerEmailForm onAdded={emailAdded} onLater={later} /></Dialog>
      )}
    </div>
  );
}
