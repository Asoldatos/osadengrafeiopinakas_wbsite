'use client';
import { Suspense } from 'react';
import GiveawayLive from '@/components/admin/GiveawayLive';
export default function Page() {
  return <Suspense fallback={<p className="muted">Φόρτωση…</p>}><GiveawayLive /></Suspense>;
}
