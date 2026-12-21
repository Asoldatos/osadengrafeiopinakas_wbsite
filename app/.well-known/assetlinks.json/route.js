import { assetLinks } from '@/lib/appApi';
export const dynamic = 'force-dynamic';
/** Android App Links: οι σύνδεσμοι osaden.gr ανοίγουν στις εφαρμογές. Τα αποτυπώματα μπαίνουν στο settings.app.android. */
export async function GET() {
  let body = []; try { body = await assetLinks(); } catch (e) { console.error('assetlinks', e); }
  return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=300' } });
}
