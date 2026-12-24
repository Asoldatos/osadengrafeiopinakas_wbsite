import { requireAdminPage } from '@/lib/auth';
export const dynamic = 'force-dynamic';
export default async function Guard({ children }) { await requireAdminPage('newsletter'); return children; }
