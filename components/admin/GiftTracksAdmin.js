'use client';
import Crud from './Crud';
import { TRACK_STEPS } from '@/lib/giftTrack.mjs';

const rnd = () => String(Math.floor(1e9 + Math.random() * 9e9));
const fields = [
  { k: 'code', label: 'Αριθμός παρακολούθησης (8–16 ψηφία)', t: 'text', hint: 'Μπαίνει στον σύνδεσμο osaden.gr/track/αριθμός. Μην τον αλλάξεις αφού τον στείλεις.' },
  { k: 'recipient', label: 'Όνομα νικητή (φαίνεται μόνο το μικρό όνομα)', t: 'text' },
  { k: 'prize', label: 'Δώρο (π.χ. Δωροκάρτα Roblox)', t: 'text' },
  { k: 'step', label: 'Βήμα', t: 'select', num: true, opts: TRACK_STEPS.map((s) => ({ v: s.n, l: `${s.n}. ${s.t}` })) },
  { k: 'eta', label: 'Αναμένεται έως (προαιρετικό, δείχνει αντίστροφη μέτρηση)', t: 'datetime' },
  { k: 'public_note', label: 'Μήνυμα στη σελίδα (προαιρετικό, το βλέπει ο νικητής)', t: 'text' },
  { k: 'note', label: 'Σημείωση για τη σύνταξη (δεν φαίνεται)', t: 'area', rows: 2 },
];
const columns = [
  { k: 'r', label: 'Νικητής · δώρο', render: (r) => <><b>{r.recipient || '—'}</b><br /><small>{r.prize}</small></> },
  { k: 'code', label: 'Αριθμός', render: (r) => <a href={`/track/${r.code}`} target="_blank" rel="noopener noreferrer">{r.code}</a> },
  { k: 's', label: 'Βήμα', render: (r) => `${r.step}. ${TRACK_STEPS[r.step - 1]?.t || ''}` },
  { k: 'updated_at', label: 'Τελευταία αλλαγή', date: true },
];
export default function GiftTracksAdmin() {
  return <Crud noToggle resource="gift_tracks" noun="παρακολούθηση" fields={fields} columns={columns}
    defaults={{ code: rnd(), recipient: '', prize: '', step: 2, eta: new Date(Date.now() + 864e5).toISOString(), public_note: '', note: '' }}
    extraActions={(r) => <button type="button" className="btn btn-ghost sm" onClick={() => { navigator.clipboard?.writeText(`${location.origin}/track/${r.code}`).catch(() => {}); }}>Αντιγραφή συνδέσμου</button>} />;
}
