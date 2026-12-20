import './globals.css';
import './ui-v2.css';
import './editor-tools.css';
import './rooms.css';
import './giveaway.css';
import './wrapped.css';
import './landing.css';
import { Comfortaa, Literata, Manrope, Roboto_Flex } from 'next/font/google';
import { getSite } from '@/lib/data';
import { MascotProvider } from '@/components/Mascot';
import { SITE_URL } from '@/lib/util';
import { imageOnly } from '@/lib/media';

const comfortaa = Comfortaa({ subsets: ['greek', 'latin'], variable: '--f-comfortaa', display: 'swap' });
const literata = Literata({ subsets: ['greek', 'latin'], variable: '--f-literata', display: 'swap' });
const manrope = Manrope({ subsets: ['greek', 'latin'], variable: '--f-manrope', display: 'swap' });
// φαρδιά/στενή, πολύ έντονη γραμματοσειρά με ελληνικά: για το Osaden Wrapped (άξονες πλάτους και κλίσης)
const flex = Roboto_Flex({ subsets: ['greek', 'latin'], variable: '--f-flex', display: 'swap', axes: ['wdth', 'slnt', 'opsz'] });

export async function generateMetadata() {
  const s = await getSite();
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: s.name, template: `%s · ${s.name}` },
    description: s.description,
    // Η Google θέλει τετράγωνο εικονίδιο, πολλαπλάσιο των 48px, στο ίδιο domain: πρώτα τα σταθερά αρχεία του site
    icons: { icon: [{ url: '/favicon.ico', sizes: '48x48' }, { url: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { url: '/favicon.png', sizes: '512x512', type: 'image/png' }, ...(imageOnly(s.faviconUrl) ? [{ url: imageOnly(s.faviconUrl), type: 'image/png' }] : [])], shortcut: '/favicon.ico', apple: '/apple-touch-icon.png' },
    openGraph: { siteName: s.name, locale: 'el_GR', type: 'website', title: s.name, description: s.description, images: imageOnly(s.ogImage) ? [imageOnly(s.ogImage)] : [] },
    twitter: { card: 'summary_large_image' },
    // Χωρίς canonical εδώ: κάθε σελίδα δηλώνει το δικό της (αλλιώς όλες θα «έδειχναν» στην αρχική).
  };
}
export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#2C5E4A' };
const HEX = /^#[0-9a-fA-F]{3,8}$/;

export default async function RootLayout({ children }) {
  const s = await getSite();
  const vars = Object.entries(s.colors || {}).filter(([, v]) => HEX.test(v)).map(([k, v]) => `--${k}:${v}`).join(';');
  const fh = ['comfortaa', 'literata', 'manrope'].includes(s.fonts?.heading) ? s.fonts.heading : 'comfortaa';
  const fb = ['comfortaa', 'literata', 'manrope'].includes(s.fonts?.body) ? s.fonts.body : 'literata';
  return (
    <html lang="el" className={`${comfortaa.variable} ${literata.variable} ${manrope.variable} ${flex.variable}`}>
      <head><style dangerouslySetInnerHTML={{ __html: `:root{${vars};--font-head:var(--f-${fh});--font-body:var(--f-${fb})}` }} /></head>
      <body>
        <MascotProvider enabled={s.mascot?.enabled !== false} messages={s.mascot?.messages || {}}>{children}</MascotProvider>
      </body>
    </html>
  );
}
