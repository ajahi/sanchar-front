import type { CSSProperties, ReactNode } from 'react';
import styles from './Loader.module.css';

/** A joint of a leg: everything inside turns around it (see Loader.module.css). */
const Bend = ({ at, by, children }: { at: string; by: number; children: ReactNode }) => (
  <g className={styles.bend} style={{ '--b': by, transformOrigin: at } as CSSProperties}>{children}</g>
);

const Leg = ({ x, children }: { x: number; children?: ReactNode }) => (
  <Bend at={`${x}px 550px`} by={-1}>
    <path d={`M${x} 550V490`} strokeWidth="24" />
    <Bend at={`${x}px 490px`} by={2}><path d={`M${x} 490V430`} strokeWidth="24" />{children}</Bend>
  </Bend>
);

// Full-screen preloader: opaque fixed layer, so the whole page looks replaced. The logo (SancharLogo.tsx, drawn here in
// parts so its legs can bend) jumps. The backend has a copy for the Instagram return (_FINISH_PAGE): change both together.
// --bg and --accent come from the new dashboard, so it follows dark mode there; other pages use the cream and red.
export function Loader() {
  return (
    <div role="status" className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-[var(--bg,#FAF3E0)]">
      <svg viewBox="0 0 600 600" aria-hidden="true" className="h-24 w-24 overflow-visible text-[var(--accent,#CC3316)]" fill="none" stroke="currentColor" strokeWidth="26" strokeLinecap="round" strokeLinejoin="round">
        <g className={styles.jump}>
          <Leg x={395} />
          <Leg x={345}>
            <Bend at="345px 430px" by={-1}>
              <g className={styles.box}>
                <path d="M120 430V230C120 145 195 125 290 125L490 155C540 165 560 205 560 260V430Z" fill="currentColor" fillOpacity="0.04" />
                <path d="M120 430V230C120 145 195 125 290 125L310 145V430Z" />
                <g fill="currentColor" stroke="none">
                  <rect x="155" y="240" width="95" height="24" rx="12" />
                  <circle cx="385" cy="230" r="22" />
                  <path className={styles.flag} d="M385 218H515V288H465V242H385Z" />
                </g>
              </g>
            </Bend>
          </Leg>
        </g>
      </svg>
      <p className="text-sm font-semibold">Loading Sanchar…</p>
    </div>
  );
}
