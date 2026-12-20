'use client';
import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { adsAllowedOn } from '@/lib/ads.mjs';

/**
 * Μία μονάδα AdSense. Πάντα με ετικέτα «Διαφήμιση» (να ξεχωρίζει από τα άρθρα μας) και με
 * data-tag-for-age-treatment (παιδιά/έφηβοι). Αν η Google δεν έχει διαφήμιση, το πλαίσιο κρύβεται.
 */
export default function AdSlot({ ad, className = '' }) {
  const path = usePathname(), ins = useRef(null);
  const ok = !!ad && adsAllowedOn(path, ad.landing);
  useEffect(() => {
    if (!ok || !ins.current || ins.current.dataset.adsbygoogleStatus) return;
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch {}
  }, [ok, path]);
  if (!ok) return null;
  return (
    <aside className={`adbox adbox-${ad.place} ${className}`} aria-label={ad.label}>
      <span className="adbox-l">{ad.label}</span>
      <ins key={path} ref={ins} className="adsbygoogle" style={{ display: 'block' }} data-ad-client={ad.client} data-ad-slot={ad.slot}
        data-ad-format="auto" data-full-width-responsive="true" data-tag-for-age-treatment={String(ad.age)} {...(ad.test ? { 'data-adtest': 'on' } : {})} />
    </aside>);
}
