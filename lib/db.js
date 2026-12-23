import { neon } from '@neondatabase/serverless';
import { makeQuery } from './heal.mjs';
import { ensureSchema, seedDefaults } from './setup.mjs';

let _sql;
export function db() {
  if (!_sql) {
    if (!process.env.DATABASE_URL) throw new Error('Λείπει το DATABASE_URL.');
    // no-store: το Next 14.2 «θυμάται» τα fetch μέσα σε GET (π.χ. αίθουσες) και ο οδηγός της Neon χρησιμοποιεί fetch
    _sql = neon(process.env.DATABASE_URL, { fetchOptions: { cache: 'no-store' } });
  }
  return _sql;
}
// Συμβατό με @neondatabase/serverless 0.x (sql(text, params)) και 1.x (sql.query(text, params)).
const exec = async (text, params = []) => { const sql = db(); return typeof sql.query === 'function' ? sql.query(text, params) : sql(text, params); };
// Αν μετά από ενημέρωση λείπει πίνακας (π.χ. δεν έτρεξε το db:setup), ο ιστότοπος τον δημιουργεί μόνος του και ξαναδοκιμάζει.
export const q = makeQuery(exec, async (run) => { await ensureSchema(run); await seedDefaults(run); });

export async function logActivity(user, action, detail = '') {
  try { await q('insert into activity(user_name,action,detail,user_id) values($1,$2,$3,$4)', [user?.username || user?.name || user?.email || '', action, String(detail).slice(0, 300), user?.user_id ?? user?.id ?? null]); } catch {}
}
