'use client';
import { Suspense } from 'react';
import LiveRemote from '@/components/admin/LiveRemote';
export default function Page() {
  return <Suspense fallback={<p className="muted">Φόρτωση…</p>}><LiveRemote /></Suspense>;
}
