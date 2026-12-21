'use client';

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import {
  ArrowRight, Check, Instagram, Clock, Image as ImageIcon, Languages, Mail, Pause, Phone, PhoneCall, Play,
  CalendarDays, UserRound, Workflow, Zap,
} from 'lucide-react';
import { SancharLogo } from '../../src/components/SancharLogo';

/** transitions.dev "Accordion expand": one FAQ entry. */
function Faq({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="t-acc border-b border-[#E6D9BF] py-5" data-open={open}>
      <button
        type="button"
        className="t-acc-head flex w-full cursor-pointer items-center justify-between gap-4 text-left text-xl font-extrabold"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {q}
        <span className="t-acc-chevron text-[#CC3316]" aria-hidden>
          <svg viewBox="0 0 16 16" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 6.5L8 10.5L12 6.5" />
          </svg>
        </span>
      </button>
      <div className="t-acc-panel">
        <div className="t-acc-panel-inner">
          <p className="pt-2 text-lg leading-relaxed">{a}</p>
        </div>
      </div>
    </div>
  );
}

type Region = 'np' | 'ae';
const PHONE = '9765944008';
const EMAIL = 'himaliamit1@gmail.com';
const SIGNUP = '/login?mode=signup';

const SHOTS = [
  { src: '/landing/chat-menu.png', alt: 'Instagram chat: the customer writes Menu denuna and the café replies with its menu image', cap: 'Customer asks for the menu. Sanchar sends it as an image.' },
  { src: '/landing/chat-order.png', alt: 'Instagram chat: the café lists the order with prices and a Rs. 1,320 total, then confirms delivery', cap: 'Sanchar confirms the order with prices and the total.' },
  { src: '/landing/chat-qr.png', alt: 'Instagram chat: the customer writes qr denuna and the café replies with a payment QR code', cap: 'Customer asks for the QR. Payment code sent instantly.' },
];

const UAE_CHAT: { me: boolean; text: string }[] = [
  { me: true, text: 'Hi, is the black abaya available in size M? Do you deliver to Dubai Marina?' },
  { me: false, text: 'Hello! Yes, size M is in stock, and we deliver to Dubai Marina next day. Shall I reserve one for you?' },
  { me: true, text: 'Yes please. Can I pay cash on delivery?' },
  { me: false, text: 'Reserved. I am passing you to our team now to confirm cash on delivery.' },
];

const STEPS = [
  ['१', 'Sign up', "Register with your business email, or your everyday Gmail, we don't judge. Fill in a few details about your shop. Two minutes, tops."],
  ['२', 'Link your socials', 'Connect Instagram, Facebook and WhatsApp. One click each. No tech degree, no IT guy, no drama.'],
  ['३', 'Show off your shop', "Add your shop info, menu or price list, and a few photos. Sanchar studies them like it's the night before exams."],
  ['४', 'Hit \u201cAI reply on\u201d', 'Flip the switch, put the kettle on and go have your chiya. Sanchar takes the DMs from here.'],
];

const FEATURES = [
  [Languages, 'Speaks like your customers', 'Understands and replies in English, Nepali (नेपाली) and Romanized Nepglish, all in the same chat.'],
  [Workflow, 'Conversation flows that close', 'Ready-made flows for restaurant orders, property visit bookings, consultations and online shops.'],
  [UserRound, 'Human takeover', "When Sanchar isn't confident, it flags the chat and your staff take over from the same inbox."],
  [Zap, 'Actions after the chat', 'Send confirmed orders to your website, notify your staff or trigger a webhook into your tools.'],
  [CalendarDays, 'Publish posts', 'Write and publish to your Facebook Page and Instagram from the same dashboard.'],
  [PhoneCall, 'Call your leads', "Hot lead in the inbox? Call them straight from Sanchar while they're still interested."],
  [ImageIcon, 'Replies with images', "Sends your menu, product photos and price lists right in the chat, so customers see what they're buying."],
  [Clock, '24/7 customer support', 'Stuck or need a change? Our team is reachable any time, day or night, on every plan.'],
] as const;

const WHO = [
  ['Restaurants', 'Menu questions, orders and delivery details, taken in chat and sent to your kitchen.', 'text-white', 'linear-gradient(135deg,#CC3316,#D81B60)'],
  ['Online shops', "Price, size and stock questions answered at once, so buyers don't drift away.", 'text-[#2A211B]', '#FFB627'],
  ['Real estate', 'Qualify buyers and tenants, then book site visits into your schedule.', 'text-[#FAF3E0]', '#2A211B'],
  ['Consultancies and agencies', 'Answer first questions and collect lead details before your counsellor calls.', 'text-[#2A211B]', '#FFFBF2'],
] as const;

const FAQ = [
  ['How does the free trial work?', `You get 2 weeks free with up to 50 messages a day. Need more time? Call us on ${PHONE} and we'll extend it. To keep going without limits, pick the Starter or Pro plan.`],
  ['Can it send photos to customers?', 'Yes. Sanchar can reply with your menu, product photos or price lists as images, right in the chat.'],
  ['Does it really understand Nepglish?', 'Yes. Customers can write "price kati ho?" or "कति पर्छ?" or "how much?" and Sanchar replies in the same style.'],
  ["What happens when it doesn't know the answer?", "It doesn't make things up. Low-confidence chats are handed to your team in the Sanchar inbox."],
  ['Do I need a Facebook Page to use Instagram?', 'No. You can connect a professional Instagram account directly with Log in with Instagram.'],
  ['How long does setup take?', 'Connect your accounts and add your business details, and we help you set up the conversation flow.'],
];

// Real clients. quote: add only their own words, with their OK; a card without one shows no quote.
const CLIENTS: { name: string; handle: string; logo: string; quote?: string }[] = [
  { name: 'The Cube Cafe', handle: '_thecube', logo: '/landing/clients/thecube.jpg' },
  { name: 'AsalSathi', handle: 'asalsathi_productions', logo: '/landing/clients/asalsathi.jpg' },
  { name: 'Boltek Enterprise', handle: 'boltek.enterprise', logo: '/landing/clients/boltek.jpg' },
];

const card = 'rounded-3xl border border-[#E6D9BF] bg-[#FFFBF2]/85 shadow-2xl shadow-amber-900/15 backdrop-blur';
const btnGhost = 'inline-flex items-center justify-center rounded-xl border border-[#E6D9BF] bg-[#FFFBF2] px-6 py-3.5 font-semibold text-[#2A211B] transition hover:border-[#CC3316]';
const eyebrow = 'text-sm font-extrabold uppercase tracking-[0.12em] text-[#CC3316]';
const h2 = 'lp-display text-[clamp(30px,3.6vw,46px)] leading-[1.1]';

function MarketToggle({ region, setRegion, long }: { region: Region; setRegion: (r: Region) => void; long?: boolean }) {
  return (
    <div role="group" aria-label="Choose your market" className="flex gap-0.5 rounded-2xl bg-[#F1E6CC] p-1 text-sm font-bold">
      {(['np', 'ae'] as const).map((r) => (
        <button
          key={r}
          type="button"
          aria-pressed={region === r}
          onClick={() => setRegion(r)}
          className={`min-h-11 cursor-pointer rounded-xl px-4 transition ${region === r ? 'bg-[#FFB627] text-[#2A211B] shadow-sm' : 'text-[#6B5D4F] hover:text-[#2A211B]'}`}
        >
          {r === 'np' ? (long ? 'Nepal · NPR' : 'Nepal') : long ? 'UAE · AED' : 'UAE'}
        </button>
      ))}
    </div>
  );
}

function ChatCarousel() {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hover, setHover] = useState(false);
  useEffect(() => {
    if (paused || hover) return;
    const t = setInterval(() => setI((n) => (n + 1) % SHOTS.length), 2000);
    return () => clearInterval(t);
  }, [paused, hover, i]); // i: a dot click restarts the 2 s count
  return (
    <div className="flex w-full max-w-[400px] flex-col gap-3">
      <div role="group" aria-label="Choose a conversation" className="flex justify-center gap-1">
        {SHOTS.map((s, n) => (
          <button key={s.src} type="button" aria-label={`Conversation ${n + 1} of ${SHOTS.length}`} aria-pressed={i === n} onClick={() => setI(n)} className="flex h-11 w-11 cursor-pointer items-center justify-center">
            <span className={`block h-3 rounded-full border-2 border-[#2A211B] transition-all ${i === n ? 'w-8 bg-[#CC3316]' : 'w-3'}`} />
          </button>
        ))}
      </div>
      <div onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} className={`relative aspect-[457/640] overflow-hidden ${card}`}>
        {SHOTS.map((s, n) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={s.src} src={s.src} alt={s.alt} aria-hidden={i !== n} className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-[1300ms] ${i === n ? 'opacity-100' : 'opacity-0'}`} />
        ))}
      </div>
      <div className="flex items-center justify-center gap-3">
        <p aria-live="polite" className="text-center text-[15px] font-medium">{SHOTS[i].cap}</p>
        <button type="button" onClick={() => setPaused((p) => !p)} aria-label={paused ? 'Play conversation slideshow' : 'Pause conversation slideshow'} className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#E6D9BF] bg-[#FFFBF2]">
          {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}

function UaeChat() {
  return (
    <div className={`w-full max-w-[440px] overflow-hidden ${card}`}>
      <div className="flex items-center justify-between gap-3 bg-[#2A211B] px-5 py-3.5 text-[#FAF3E0]">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FFB627] font-extrabold text-[#2A211B]">M</span>
          <span className="leading-tight"><b className="block">Marina Modest Wear</b><span className="text-xs text-[#D9CCAE]">WhatsApp · replied by Sanchar</span></span>
        </div>
      </div>
      <div className="flex flex-col gap-3 p-5">
        {UAE_CHAT.map((m, n) => (
          <p key={n} className={`max-w-[80%] rounded-2xl px-4 py-2.5 leading-snug ${m.me ? 'self-start rounded-bl-sm border border-[#E6D9BF] bg-white' : 'btn-pop self-end rounded-br-sm'}`}>{m.text}</p>
        ))}
      </div>
    </div>
  );
}

/** Scroll reveal: the hero's texts reveal (rise, blur, fade) played once when the block first scrolls into view.
 *  dur: its length in ms (1300 to 1500 down the page); delay: ms before it starts. Reduced motion: globals.css shows it at once. */
function Reveal({ children, dur = 1300, delay = 0 }: { children: ReactNode; dur?: number; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') { setShown(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setShown(true); io.disconnect(); } }, { threshold: 0.12 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`t-stagger${shown ? ' is-shown' : ''}`} style={{ '--stagger-dur': `${dur}ms` } as CSSProperties}>
      <div className="t-stagger-line" style={{ transitionDelay: `${delay}ms` }}>{children}</div>
    </div>
  );
}

export default function LandingPage() {
  const [region, setRegion] = useState<Region>('np');
  const np = region === 'np';
  const plans = [
    { name: 'Free trial', blurb: 'Try Sanchar on your own customers for 2 weeks.', price: 'Free', per: 'for 2 weeks', cta: 'Start free trial', href: SIGNUP,
      items: ['Up to 50 messages a day', 'All channels and features', 'Replies with images', '24/7 customer support', `Need more time? Call ${PHONE} to extend your trial`] },
    { name: 'Starter', blurb: 'Keep going after your trial, with no message limit.', price: np ? 'NPR 3,000' : 'AED 249', per: '/ month', cta: 'Choose Starter', href: SIGNUP,
      items: ['Unlimited messages', '1 channel (Instagram, Messenger or WhatsApp)', np ? 'Replies in English, Nepali and Nepglish' : 'Replies in English', 'Replies with images', 'Human takeover inbox', '24/7 customer support'] },
    { name: 'Pro', blurb: 'No limit on anything. For businesses that sell in chat every day.', price: np ? 'NPR 6,000' : 'AED 499', per: '/ month', cta: 'Choose Pro', href: SIGNUP, dark: true,
      items: ['Everything in Starter', 'All 3 channels in one inbox', 'Unlimited messages, staff and flows', 'Conversation flow for your business type', 'Orders sent to your website or staff', 'Post publishing and calling leads'] },
    { name: 'Custom', blurb: 'A custom application built around how your business works.', price: 'Talk to us', per: '', cta: 'Email us', href: `mailto:${EMAIL}?subject=Sanchar%20custom%20application`,
      items: ['Custom conversation flows and tools', 'Integration with your own systems', 'Multi-branch and high-volume setups', `Email us directly: ${EMAIL}`] },
  ];

  return (
    <div className="lp min-h-screen overflow-x-clip text-[#2A211B]">
      {/* HERO: text left, chat carousel right; plain CSS glows (the three.js bubbles made this page slow) */}
      <section className="relative lg:h-screen lg:max-h-[960px] lg:min-h-[760px]">
        <div aria-hidden className="absolute inset-0" style={{ background: 'radial-gradient(900px 600px at 15% 25%, rgba(255,182,39,.28), transparent 70%), radial-gradient(800px 600px at 85% 10%, rgba(216,27,96,.16), transparent 70%)' }} />

        <header className="relative z-10 flex flex-wrap items-center justify-between gap-4 px-5 pt-5 sm:px-10 sm:pt-8">
          <a href="#top" className="flex items-center gap-3">
            <span className="btn-pop flex h-10 w-10 items-center justify-center rounded-xl p-1.5"><SancharLogo className="h-6 w-6 text-[#FFFBF2]" /></span>
            <span className="text-lg font-bold" style={{ letterSpacing: '.22em' }}>SANCHAR</span>
            <span className="text-sm font-semibold text-[#CC3316]">सञ्चार</span>
          </a>
          <nav className="hidden items-center gap-6 font-medium md:flex">
            <a href="#how" className="hover:text-[#CC3316]">How it works</a>
            <a href="#features" className="hover:text-[#CC3316]">Features</a>
            <a href="#pricing" className="hover:text-[#CC3316]">Pricing</a>
            <a href="#faq" className="hover:text-[#CC3316]">FAQ</a>
          </nav>
          <div className="flex flex-wrap items-center gap-3">
            <MarketToggle region={region} setRegion={setRegion} />
            <a href="/login" className="px-2 py-2.5 font-bold hover:text-[#CC3316]">Log in</a>
            <a href={SIGNUP} className="btn-pop hidden rounded-xl px-5 py-2.5 font-bold sm:inline-block">Start free trial</a>
          </div>
        </header>

        <div id="top" className="pointer-events-none relative z-10 flex flex-col gap-10 px-5 pb-12 pt-10 sm:px-10 *:pointer-events-auto lg:absolute lg:inset-0 lg:flex-row lg:items-center lg:justify-evenly lg:pb-0 lg:pt-24">
          {/* transitions.dev texts reveal, page-load variant: lines rise in one after another; the key replays it when the market changes */}
          <div key={region} className="t-stagger is-auto mx-auto flex max-w-xl flex-col items-start gap-6 lg:mx-0">
            <span className="t-stagger-line rounded-full bg-[#FFB627] px-3 py-1.5 text-xs font-extrabold uppercase tracking-[0.12em]">AI sales and support for Instagram, Messenger and WhatsApp</span>
            <div className="flex flex-col gap-6">
              {np ? (
                <h1 className="t-stagger-line t-stagger-line--1 lp-display text-[clamp(38px,5vw,62px)] leading-[1.08]">Every DM answered. <span className="text-[#CC3316]">In Nepali, Nepglish or English.</span></h1>
              ) : (
                <>
                  <h1 className="t-stagger-line t-stagger-line--1 lp-display text-[clamp(38px,5vw,62px)] leading-[1.08]">Every DM answered, <span className="text-[#CC3316]">before your competitor replies.</span></h1>
                  <p className="t-stagger-line t-stagger-line--2 max-w-lg text-lg leading-relaxed text-[#6B5D4F]">Sanchar answers WhatsApp, Instagram and Messenger enquiries in seconds, qualifies leads and takes bookings around the clock. Your team steps in only when it matters.</p>
                </>
              )}
            </div>
            <div className={`t-stagger-line t-stagger-line--${np ? 2 : 3} flex flex-wrap gap-3`}>
              <a href={SIGNUP} className="btn-pop inline-flex items-center gap-2 rounded-xl px-6 py-3.5 font-bold">Start 2-week free trial <ArrowRight className="h-4 w-4" /></a>
              <a href="#pricing" className={btnGhost}>See plans</a>
            </div>
            <ul className={`t-stagger-line t-stagger-line--${np ? 3 : 4} flex flex-col items-start gap-2.5 font-medium`}>
              {['24/7 customer support', 'Built on official Meta APIs', 'Meta business-verified', 'No Facebook Page needed for Instagram'].map((t) => (
                <li key={t} className="flex items-center gap-2"><Check className="h-[18px] w-[18px] text-[#CC3316]" strokeWidth={2.6} />{t}</li>
              ))}
            </ul>
          </div>
          <div key={region} className="t-stagger is-auto lg:w-[420px] lg:shrink-0"><div className="t-stagger-line t-stagger-line--1 flex w-full justify-center">{np ? <ChatCarousel /> : <UaeChat />}</div></div>
        </div>
      </section>

      {/* CLIENTS */}
      <section aria-labelledby="clients-title" className="mx-auto flex max-w-6xl flex-col gap-8 px-6 py-16">
        <Reveal dur={1400}><div className="flex flex-col gap-2.5"><span className={eyebrow}>Our clients</span><h2 id="clients-title" className={h2}>Businesses already answering with Sanchar</h2></div></Reveal>
        <Reveal dur={1500} delay={150}><div className="grid gap-6 md:grid-cols-3">
          {CLIENTS.map((c) => (
            <figure key={c.handle} className={`${card} flex flex-col items-center gap-5 p-8 text-center`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={c.logo} alt={`${c.name} logo`} width={128} height={128} className="h-32 w-32 rounded-full object-cover shadow-lg ring-4 ring-white" />
              {c.quote && <blockquote className="text-lg leading-relaxed">&ldquo;{c.quote}&rdquo;</blockquote>}
              <figcaption className="flex flex-col items-center gap-1.5">
                <b className="text-2xl font-extrabold">{c.name}</b>
                <a href={`https://www.instagram.com/${c.handle}/`} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 text-lg font-semibold text-[#CC3316] hover:underline">
                  <Instagram className="h-5 w-5" aria-hidden />@{c.handle}
                </a>
              </figcaption>
            </figure>
          ))}
        </div></Reveal>
      </section>

      {/* CHANNEL STRIP */}
      <section className="bg-[#2A211B] text-[#FAF3E0]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-5 px-6 py-7">
          <span className="lp-display text-2xl">One inbox for every channel</span>
          <div className="flex flex-wrap gap-7 text-lg font-bold"><span>Instagram</span><span>Messenger</span><span>WhatsApp</span></div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how" className="mx-auto flex max-w-6xl flex-col gap-10 px-6 pb-10 pt-24">
        <Reveal dur={1300}><div className="flex flex-col gap-2.5"><span className={eyebrow}>How to make it work</span><h2 className={h2}>Four steps. Zero headaches.</h2></div></Reveal>
        <Reveal dur={1400} delay={150}><div className="grid gap-7 md:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(([n, t, d]) => (
            <div key={t} className={`${card} flex flex-col gap-3 p-7`}>
              <span className="text-[56px] font-bold leading-none text-[#CC3316]" style={{ fontFamily: 'Mukta, sans-serif' }}>{n}</span>
              <h3 className="text-2xl font-extrabold">{t}</h3>
              <p className="text-lg leading-relaxed">{d}</p>
            </div>
          ))}
        </div></Reveal>
      </section>

      {/* PRICING */}
      <section id="pricing" className="bg-[#F1E6CC]">
        <div className="mx-auto flex max-w-6xl flex-col gap-10 px-6 py-24">
          <Reveal dur={1300}><div className="flex flex-wrap items-end justify-between gap-5">
            <div className="flex flex-col gap-2.5">
              <span className={eyebrow}>Pricing</span>
              <h2 className={h2}>Start free. Pay when it sells.</h2>
              <p className="text-lg">Prices shown in {np ? 'Nepali rupees (NPR)' : 'UAE dirhams (AED)'}, billed monthly.</p>
            </div>
            <MarketToggle region={region} setRegion={setRegion} long />
          </div></Reveal>
          <Reveal dur={1500} delay={150}><div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
            {plans.map((p) => (
              <div key={p.name} className={`relative flex flex-col gap-4 rounded-3xl p-7 ${p.dark ? 'bg-[#2A211B] text-[#FAF3E0] shadow-2xl shadow-rose-900/30' : card}`}>
                {p.dark && <span className="absolute -top-3.5 right-5 rounded-full bg-[#FFB627] px-3 py-1 text-xs font-extrabold tracking-widest text-[#2A211B]">NO LIMITS</span>}
                <h3 className="text-2xl font-extrabold">{p.name}</h3>
                <p className="leading-snug">{p.blurb}</p>
                <p className="flex flex-wrap items-baseline gap-1.5"><span className="lp-display text-3xl">{p.price}</span>{p.per && <span>{p.per}</span>}</p>
                <ul className="flex list-disc flex-col gap-2 pl-5 leading-snug">{p.items.map((it) => <li key={it}>{it}</li>)}</ul>
                <a href={p.href} className={`mt-auto rounded-xl px-4 py-3.5 text-center font-bold ${p.dark ? 'btn-pop' : 'border border-[#E6D9BF] bg-[#FFFBF2] text-[#2A211B] hover:border-[#CC3316]'}`}>{p.cta}</a>
              </div>
            ))}
          </div></Reveal>
          <p className="text-sm">Meta&apos;s own WhatsApp messaging fees, where they apply, are billed at cost.</p>
        </div>
      </section>

      {/* FEATURES */}
      <section id="features" className="mx-auto flex max-w-6xl flex-col gap-10 px-6 py-20">
        <Reveal dur={1300}><div className="flex max-w-3xl flex-col gap-2.5"><span className={eyebrow}>Features</span><h2 className={h2}>More than a chatbot. A salesperson that never sleeps.</h2></div></Reveal>
        <Reveal dur={1400} delay={150}><div className="grid gap-px overflow-hidden rounded-2xl border border-[#E6D9BF] bg-[#E6D9BF] sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(([Icon, t, d]) => (
            <div key={t} className="flex flex-col gap-2.5 bg-[#FFFBF2] p-7">
              <Icon className="h-8 w-8 text-[#CC3316]" strokeWidth={2} aria-hidden />
              <h3 className="text-xl font-extrabold">{t}</h3>
              <p className="leading-relaxed">{d}</p>
            </div>
          ))}
        </div></Reveal>
      </section>

      {/* WHO IT'S FOR */}
      <section className="mx-auto flex max-w-6xl flex-col gap-7 px-6 pb-20">
        <Reveal dur={1300}><h2 className="lp-display text-[clamp(28px,3vw,38px)] leading-[1.1]">Made for businesses that sell in the DMs</h2></Reveal>
        <Reveal dur={1400} delay={150}><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {WHO.map(([t, d, text, bg]) => (
            <div key={t} className={`flex flex-col gap-2 rounded-2xl border border-[#E6D9BF] p-6 ${text}`} style={{ background: bg }}>
              <h3 className="text-xl font-extrabold">{t}</h3>
              <p className="leading-relaxed">{d}</p>
            </div>
          ))}
        </div></Reveal>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto flex max-w-3xl flex-col gap-6 px-6 py-24">
        <Reveal dur={1300}><h2 className={h2}>Questions</h2></Reveal>
        <Reveal dur={1500} delay={150}><div className="border-t border-[#E6D9BF]">
          {FAQ.map(([q, a]) => <Faq key={q} q={q} a={a} />)}
        </div></Reveal>
      </section>

      {/* FINAL CTA */}
      <section className="btn-pop">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-8 px-6 py-20">
          <Reveal dur={1500}><div className="flex max-w-2xl flex-col gap-3">
            <h2 className="lp-display text-[clamp(32px,4vw,50px)] leading-[1.05]">Stop losing sales to slow replies.</h2>
            <p className="text-xl leading-relaxed">Start your 2-week free trial today, or email us and we&apos;ll help you set Sanchar up on your own account.</p>
          </div></Reveal>
          <Reveal dur={1500} delay={200}><div className="flex flex-wrap gap-3">
            <a href={SIGNUP} className="rounded-xl bg-[#FAF3E0] px-7 py-4 font-bold text-[#2A211B]">Start free trial</a>
            <a href={`mailto:${EMAIL}?subject=Sanchar%20demo`} className="rounded-xl border-2 border-white px-7 py-4 font-bold text-white">Email us</a>
          </div></Reveal>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-[#2A211B] text-[#D9CCAE]">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-8 px-6 py-12">
          <div className="flex flex-col gap-2">
            <span className="flex items-center gap-3">
              <span className="btn-pop flex h-10 w-10 items-center justify-center rounded-xl p-1.5"><SancharLogo className="h-6 w-6 text-[#FFFBF2]" /></span>
              <span className="text-xl font-bold text-[#FAF3E0]" style={{ letterSpacing: '.22em' }}>SANCHAR</span>
              <span className="font-semibold text-[#FFB627]">सञ्चार</span>
            </span>
            <span>A product of Ajahi Solutions</span>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="font-extrabold text-[#FAF3E0]">Contact</span>
            <a href={`mailto:${EMAIL}`} className="flex items-center gap-2 hover:text-white"><Mail className="h-4 w-4" />{EMAIL}</a>
            <a href={`tel:+977${PHONE}`} className="flex items-center gap-2 hover:text-white"><Phone className="h-4 w-4" />{PHONE}</a>
            <span>Support: 24/7</span>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="font-extrabold text-[#FAF3E0]">Legal</span>
            <a href="/terms" className="hover:text-white">Terms of service</a>
            <a href="/privacy" className="hover:text-white">Privacy policy</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
