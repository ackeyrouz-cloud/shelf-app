// Writes a targets save to profiles, with the error checked. The client is
// passed in, so tests can fake a failure and check the rollback.
type DbError = { code?: string; message?: string } | null;

export interface ProfilesClient {
  from(table: 'profiles'): {
    upsert(row: Record<string, unknown>): {
      select(): { single(): PromiseLike<{ data: unknown; error: DbError }> };
    };
  };
}

/** The column a "column doesn't exist" error names, or null for any other error. */
export function missingColumn(error: DbError): string | null {
  if (!error) return null;
  const message = error.message ?? '';
  if (error.code === '42703') return /column "?([a-z_]+)"?/i.exec(message)?.[1] ?? null;
  if (error.code === 'PGRST204') return /'([a-z_]+)' column/i.exec(message)?.[1] ?? null;
  return null;
}

export type SaveResult<T> =
  | { ok: true; profile: T }
  | { ok: false; error: DbError; reason: 'error' | 'split-unavailable' };

/**
 * Upserts the row. A column from a migration that hasn't been run yet is
 * dropped and the save retried, one named column at a time, so columns
 * that do exist are never lost. A custom split can't be saved without its
 * columns: that returns ok: false instead of a quiet partial save.
 */
export async function saveProfileRow<T>(client: ProfilesClient, row: Record<string, unknown>): Promise<SaveResult<T>> {
  let current = { ...row };
  for (let attempt = 0; attempt < 8; attempt++) {
    const { data, error } = await client.from('profiles').upsert(current).select().single();
    if (!error) return { ok: true, profile: data as T };
    const column = missingColumn(error);
    if (!column || !(column in current)) return { ok: false, error, reason: 'error' };
    if (column.startsWith('macro_') && current.macro_split_custom === true) {
      return { ok: false, error, reason: 'split-unavailable' };
    }
    const { [column]: _dropped, ...rest } = current;
    current = rest;
  }
  return { ok: false, error: { message: 'too many missing columns' }, reason: 'error' };
}
