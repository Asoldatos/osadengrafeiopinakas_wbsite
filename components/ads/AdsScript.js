'use client';
import Script from 'next/script';
import { usePathname } from 'next/navigation';
import { adsAllowedOn } from '@/lib/ads.mjs';
/** Φορτώνει το adsbygoogle.js μόνο σε σελίδες που επιτρέπονται διαφημίσεις. */
export default function AdsScript({ client, landing }) {
  const path = usePathname();
  if (!client || !adsAllowedOn(path, landing)) return null;
  return <Script id="adsbygoogle-js" async strategy="afterInteractive" crossOrigin="anonymous" src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(client)}`} />;
}
