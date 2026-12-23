import { NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
/** Σύντομος σύνδεσμος για το κινητό: osaden.gr/obs → χειριστήριο live (ζητά σύνδεση διαχειριστή). */
export function GET(req) {
  return NextResponse.redirect(new URL('/editor-panel/live', req.url), 307);
}
