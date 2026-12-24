import type { Metadata } from 'next';
import { Inter, Outfit } from 'next/font/google';
import { Shell } from '@/src/dashboard/Shell';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const outfit = Outfit({ subsets: ['latin'], variable: '--font-outfit' });

export const metadata: Metadata = {
  title: 'Sanchar',
  robots: { index: false },
};

// Runs before first paint, so a saved theme or folded sidebar never flashes the default first.
const themeScript = `try{document.documentElement.dataset.theme=localStorage.getItem('theme')||'light';if(localStorage.getItem('side')==='mini')document.documentElement.dataset.side='mini'}catch{}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${outfit.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="font-sans antialiased">
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
