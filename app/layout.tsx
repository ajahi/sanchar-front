import type { Metadata } from 'next';
import './globals.css';

const title = 'Sanchar AI — Omnichannel RAG Dispatch';
const description =
  'Sanchar safety matchbox-styled omnichannel customer support and sales automation platform with Context-Aware RAG in Nepali, Nepglish, and English for social commerce merchants.';

// Without an og:image, Facebook/WhatsApp pick any picture on the page (it showed a client logo).
const ogImage = { url: '/og-image.png', width: 1024, height: 1024, alt: 'Sanchar mailbox logo' }; // copy of Images/sanchar-mailbox-logo-cream-1024.png

export const metadata: Metadata = {
  metadataBase: new URL('https://sanchar.utsavupahar.com'),
  title,
  description,
  openGraph: { title, description, type: 'website', siteName: 'Sanchar', url: '/', images: [ogImage] },
  facebook: { appId: '1286637163509809' }, // public Meta App ID (fb:app_id), not the secret
  twitter: { card: 'summary', images: [ogImage.url] }, // square logo: the large card would crop it
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Josefin+Sans:ital,wght@0,300..700;1,400&family=Archivo:wght@400;500;600;700;800&family=Archivo+Black&family=Mukta:wght@400;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      {/* theme-clean + theme-soft: the cream app-wide look (globals.css); /new-theme nests its own theme-clean on top */}
      <body className="theme-clean theme-soft">{children}</body>
    </html>
  );
}
