import { q } from '@/lib/db';

/**
 * «Αντικατάσταση εικόνας»: η νέα εικόνα παίρνει νέα διεύθυνση, οπότε η παλιά διεύθυνση αλλάζει
 * σε ΚΑΘΕ κείμενο/JSON της βάσης που την περιέχει (άρθρα, σελίδες, ρυθμίσεις, θέματα…) πριν σβηστεί το παλιό αρχείο.
 * Οι διευθύνσεις του Blob είναι μοναδικές (τυχαίο επίθεμα), οπότε η αντικατάσταση δεν πειράζει τίποτα άλλο.
 * Επιστρέφει πόσες γραμμές άλλαξαν.
 */
export async function rewriteUrlEverywhere(oldUrl, newUrl) {
  if (!oldUrl || !newUrl || oldUrl === newUrl || !/^https:\/\/[^\s'"]+$/.test(oldUrl)) return 0;
  const cols = await q(`select c.table_name t, c.column_name c, c.data_type d
    from information_schema.columns c join information_schema.tables t on t.table_name=c.table_name and t.table_schema=c.table_schema
    where c.table_schema='public' and t.table_type='BASE TABLE' and c.data_type in ('text','character varying','jsonb','json')
      and c.table_name not in ('media','sessions','student_sessions','activity_log','room_events','room_signals')`);
  const id = (s) => `"${String(s).replace(/"/g, '""')}"`;
  let changed = 0;
  for (const { t, c, d } of cols) {
    const col = id(c), tbl = id(t);
    const set = d === 'jsonb' ? `replace(${col}::text, $1, $2)::jsonb` : d === 'json' ? `replace(${col}::text, $1, $2)::json` : `replace(${col}, $1, $2)`;
    try {
      const r = await q(`update ${tbl} set ${col}=${set} where strpos(${col}::text, $1) > 0 returning 1`, [oldUrl, newUrl]);
      changed += r.length;
    } catch (e) { console.error('rewriteUrl', t, c, e.message); throw e; }
  }
  return changed;
}
