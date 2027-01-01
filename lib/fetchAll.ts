interface Page<T> {
  data: T[] | null;
  error: { message: string } | null;
  count?: number | null;
}

const PAGE = 1000;

/**
 * Every row of a query. Supabase returns at most 1000 rows per request and
 * says nothing when it leaves some out, which silently lowers any total.
 * The query must ask for `{ count: 'exact' }` and have a stable order.
 */
export async function fetchAll<T>(
  page: (from: number, to: number) => PromiseLike<Page<T>>,
): Promise<{ data: T[]; error: Page<T>['error'] }> {
  const first = await page(0, PAGE - 1);
  const rows = first.data ?? [];
  const size = rows.length;
  if (first.error || size === 0) return { data: rows, error: first.error };

  const rest: PromiseLike<Page<T>>[] = [];
  for (let from = size; from < (first.count ?? size); from += size) rest.push(page(from, from + size - 1));
  for (const next of await Promise.all(rest)) {
    if (next.error) return { data: [], error: next.error };
    rows.push(...(next.data ?? []));
  }
  return { data: rows, error: null };
}
