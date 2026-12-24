import { SancharLogo } from './SancharLogo';
import styles from './Loader.module.css';

// Full-screen preloader: opaque fixed layer, so the whole page looks replaced. The logo's flag goes up and down.
// --bg and --accent come from the new dashboard, so it follows dark mode there; other pages use the cream and red.
export function Loader() {
  return (
    <div role="status" className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-[var(--bg,#FAF3E0)]">
      <SancharLogo className="h-24 w-24 text-[var(--accent,#CC3316)]" flagClassName={styles.flag} />
      <p className="text-sm font-semibold">Loading Sanchar…</p>
    </div>
  );
}
