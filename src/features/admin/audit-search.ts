import { foldText } from '@/lib/format';
import type { AdminRepository, AuditFilter, Page } from './admin-repository';

const PAGE_SIZE = 100;
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

async function matchingIds(read: (cursor?: string) => Promise<Page<{ id: string }>>) {
  const ids = new Set<string>();
  let cursor: string | undefined;
  do {
    const page = await read(cursor);
    for (const { id } of page.items) ids.add(id);
    cursor = page.next_cursor ?? undefined;
  } while (cursor);
  return ids;
}

/** Filter one batch, keeping the server cursor so matches in older logs are still reachable. */
export async function searchAuditPage(
  admin: AdminRepository,
  filter: AuditFilter,
  term: string,
  cursor: string | undefined,
  signal: AbortSignal,
) {
  const isEmail = term.includes('@');
  // Finance knows no trip names, so its rows are found through the trips themselves.
  const needsTripNames =
    (filter.service === 'finance' || filter.service === 'all') && !isEmail && !UUID.test(term);
  const lookup = { q: term, limit: PAGE_SIZE };
  const [page, users, trips] = await Promise.all([
    admin.audit({ ...filter, limit: PAGE_SIZE }, cursor, signal),
    isEmail ? matchingIds((after) => admin.users(lookup, after, signal)) : undefined,
    needsTripNames ? matchingIds((after) => admin.trips(lookup, after, signal)) : undefined,
  ]);

  const items = page.items.filter(({ actor, target, correlation_id }) => {
    if (actor.id && users?.has(actor.id)) return true;
    if (target.type === 'USER' && users?.has(target.id)) return true;
    if (target.type === 'TRIP' && trips?.has(target.id)) return true;
    return [actor.name, actor.id, target.name, target.id, correlation_id].some(
      (value) => value && foldText(value).includes(term),
    );
  });
  return { ...page, items };
}
