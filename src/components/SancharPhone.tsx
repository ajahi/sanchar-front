"use client";

/**
 * The hero phone: three short chats, one per channel, played in a loop. When a chat ends, the saved order or
 * enquiry slides out as a ticket: what the shop's staff get.
 *
 *   <SancharPhone />            in the hero's right column (it scales down to a 300px wide column)
 *
 * Change what it says in SCENES. Colours and sizes: SancharPhone.module.css; the
 * phone's height can be set from outside with --phone-h: it scales as a whole, never squashed.
 */
import { useEffect, useRef, useState } from "react";
import css from "./SancharPhone.module.css";

type Message = { from: "customer" | "shop"; text: string; photo?: string }; // photo: a file in the public folder
type Scene = {
  id: string;
  channel: string;
  shop: string;
  initials: string;
  tint: string; // the shop's avatar
  bubble: string; // the customer's bubbles, in the channel's own colour
  onBubble: string;
  messages: Message[];
  ticket: { title: string; lines: string[]; next: string };
  caption: string;
};

export const SCENES: Scene[] = [
  {
    id: "instagram",
    channel: "Instagram",
    shop: "Pokhara Momo House",
    initials: "PM",
    tint: "#1f5c43",
    bubble: "#4f55f0",
    onBubble: "#fff",
    messages: [
      { from: "customer", text: "duita momo pathaidinu na" },
      { from: "shop", text: "Hajur! Kun momo?\nBuff Jhol, Rs 250\nChicken Steam, Rs 220" },
      { from: "customer", text: "buff jhol. Lakeside ma, Sita, 98XXXXXXXX" },
      { from: "shop", text: "Tapai ko order:\n2 x Buff Jhol Momo, Rs 250\nDelivery Lakeside, Rs 80\nTotal: Rs 580\n\nYo order thik cha?" },
      { from: "customer", text: "ho" },
      { from: "shop", text: "Dhanyabad! Order paayau. Confirm garna hamro team le chadai call garnecha." },
    ],
    ticket: { title: "New order from Sita", lines: ["2 x Buff Jhol Momo", "Lakeside", "Rs 580"], next: "Call to confirm" },
    caption: "It asks which momo, adds up the total and hands your staff the order.",
  },
  {
    id: "whatsapp",
    channel: "WhatsApp",
    shop: "Himchuli Education",
    initials: "HE",
    tint: "#23477a",
    bubble: "#d5f5c8",
    onBubble: "#12301b",
    messages: [
      { from: "customer", text: "Mero GPA 2.4 cha, Australia milcha?" },
      { from: "shop", text: "Chinta nagarnus. Milcha ki mildaina, tapai ko document hereri matra bhanna sakincha. Kun course sochnu bhako?" },
      { from: "customer", text: "Hospitality. Visa guarantee cha?" },
      { from: "shop", text: "Visa ko guarantee kasaile dina sakdaina, decision embassy ko ho. Counselor sanga kura garna naam ra phone dinus hai." },
      { from: "customer", text: "Aarav, 98XXXXXXXX. Aaitabar 2 baje" },
      { from: "shop", text: "Dhanyabad Aarav ji! Hamro team le chadai samparka garnecha." },
    ],
    ticket: { title: "New enquiry from Aarav", lines: ["Australia, Hospitality", "GPA 2.4", "Sunday, 2 pm"], next: "Counsellor to call" },
    caption: "Honest answers, no visa promises, and the student's details saved.",
  },
  {
    id: "messenger",
    channel: "Messenger",
    shop: "Rangeen Kurtha",
    initials: "RK",
    tint: "#8a2350",
    bubble: "#0a7cff",
    onBubble: "#fff",
    messages: [
      { from: "customer", text: "Tihar ko lagi rato kurtha cha?" },
      { from: "shop", text: "Cha hajur! Red Kurtha, Rs 1,800 ho." },
      { from: "shop", text: "Red Kurtha", photo: "/landing/red-kurtha.jpg" },
      { from: "customer", text: "M size, Butwal ma pathaunu. Rama, 98XXXXXXXX" },
      { from: "shop", text: "1 x Red Kurtha, M size\nButwal\n\nYo order thik cha?" },
      { from: "customer", text: "thik cha" },
      { from: "shop", text: "Dhanyabad! Order paayau. Confirm garna hamro team le chadai call garnecha." },
    ],
    ticket: { title: "New order from Rama", lines: ["1 x Red Kurtha, M", "Butwal", "Rs 1,800 + delivery"], next: "Call to confirm" },
    caption: "Sends the product photo, then takes the size and the address.",
  },
];

const TYPING = 1100; // ms the shop "types"
const READ = 950; // ms before the next message, plus reading time
const HOLD = 4200; // ms the finished chat and its ticket stay

export default function SancharPhone() {
  const [at, setAt] = useState(0); // the scene
  const [step, setStep] = useState(1); // messages shown; one more than all of them = the ticket too
  const [typing, setTyping] = useState(false);
  const [paused, setPaused] = useState(false);
  const [seen, setSeen] = useState(true); // on screen
  const root = useRef<HTMLDivElement>(null);
  const log = useRef<HTMLDivElement>(null);

  const scene = SCENES[at];
  const done = step > scene.messages.length;

  // Reduced motion: no loop, each chat shown finished; the channel buttons still switch.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPaused(true);
      setStep(99);
    }
  }, []);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (paused || !seen) return;
    const next = scene.messages[step];
    let wait: number;
    let then: () => void;
    if (done) {
      wait = HOLD;
      then = () => { setAt((at + 1) % SCENES.length); setStep(1); };
    } else if (next?.from === "shop" && !next.photo && !typing) {
      wait = READ;
      then = () => setTyping(true);
    } else {
      wait = typing ? TYPING : READ + scene.messages[step - 1].text.length * 14;
      then = () => { setTyping(false); setStep(step + 1); };
    }
    const t = window.setTimeout(then, wait);
    return () => window.clearTimeout(t);
  }, [at, step, typing, paused, seen, done, scene]);

  useEffect(() => {
    const el = log.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: paused ? "auto" : "smooth" });
  }, [at, step, typing, paused]);

  const show = (i: number) => {
    setAt(i);
    setTyping(false);
    setStep(paused ? 99 : 1);
  };

  return (
    <div className={css.root} ref={root}>
      <div className={css.channels} role="group" aria-label="Choose a chat">
        {SCENES.map((s, i) => (
          <button key={s.id} type="button" aria-pressed={i === at} onClick={() => show(i)}>{s.channel}</button>
        ))}
      </div>

      <div className={css.stage}>
        <div className={css.phone}>
          <div className={css.screen}>
            <div className={css.status} aria-hidden="true">
              <span>2:04</span><i />
              <svg viewBox="0 0 40 12"><path d="M0 8h2v4H0zM4 5.500h2V12H4zM8 3h2v9H8zM12 0h2v12h-2z" /><rect x="19.500" y="1" width="17" height="10" rx="2.500" fill="none" stroke="currentColor" /><rect x="21.500" y="3" width="11" height="6" rx="1" /><path d="M38 4.500v3" stroke="currentColor" strokeWidth="1.500" /></svg>
            </div>
            <div className={css.head}>
              <span className={css.avatar} style={{ background: scene.tint }}>{scene.initials}</span>
              <span><b>{scene.shop}</b><small>{scene.channel}</small></span>
            </div>

            <div className={css.log} ref={log} key={scene.id} aria-hidden="true">
              <div className={css.pad} />
              {scene.messages.slice(0, step).map((m, i) => (
                <div key={i} className={`${css.msg} ${css[m.from]} ${m.photo ? css.photo : ""}`}
                  style={m.from === "customer" ? { background: scene.bubble, color: scene.onBubble } : undefined}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {m.photo ? <img src={m.photo} alt="" /> : m.text}
                </div>
              ))}
              {typing && <div className={`${css.msg} ${css.shop} ${css.typing}`}><i /><i /><i /></div>}
            </div>

            <div className={css.input} aria-hidden="true">Message<svg viewBox="0 0 20 20"><path d="M2.500 10 17 3l-4.500 14-3-5.500z" /></svg></div>
          </div>
        </div>

        <div className={`${css.ticket} ${done ? css.out : ""}`} aria-hidden="true">
          <b>{scene.ticket.title}</b>
          {scene.ticket.lines.map((l) => <span key={l}>{l}</span>)}
          <em>{scene.ticket.next}</em>
        </div>
      </div>

      <div className={css.foot}>
        <p>{scene.caption}</p>
        <button type="button" onClick={() => { if (paused && done) show((at + 1) % SCENES.length); setPaused(!paused); if (paused) setStep((s) => (s > 90 ? 1 : s)); }}
          aria-label={paused ? "Play the chats" : "Pause the chats"}>
          <svg viewBox="0 0 20 20" aria-hidden="true">{paused ? <path d="M6 3.500 16 10 6 16.500z" /> : <path d="M5 4h3.500v12H5zM11.500 4H15v12h-3.500z" />}</svg>
        </button>
      </div>
    </div>
  );
}
