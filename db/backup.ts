import { mkdir, mkdtemp, open, rename, rm, statfs } from 'node:fs/promises';
import path from 'node:path';
import type { Client } from '@libsql/client';

/** What stays free on the database's disk: on a full one every save is refused. */
const RESERVE_BYTES = 50 * 1024 * 1024;

const megabytes = (bytes: number) => `${Math.ceil(bytes / 1024 / 1024)} MB`;

/** The database file's folder; null for a remote database, whose host keeps its history, and for one in memory. */
async function databaseFolder(client: Client): Promise<string | null> {
  if (client.protocol !== 'file') return null;
  const { rows } = await client.execute("SELECT file FROM pragma_database_list WHERE name = 'main'");
  const file = rows[0]?.['file'];
  return typeof file === 'string' && file !== '' ? path.dirname(file) : null;
}

/** Where the database's copies are, or null when it is not a file. */
export async function backupsFolder(client: Client): Promise<string | null> {
  const folder = await databaseFolder(client);
  return folder === null ? null : path.join(folder, 'backups');
}

async function freeBytes(folder: string): Promise<number> {
  const { bavail, blocks, bsize } = await statfs(folder);
  // Some network disks do not say, and answer 0 for everything.
  return blocks === 0 ? Infinity : bavail * bsize;
}

/** Whether anyone has signed up. A database without accounts is a new one, or not the one meant. */
export async function hasAccounts(client: Client): Promise<boolean> {
  const table = await client.execute("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'user'");
  return table.rows.length > 0 && (await client.execute('SELECT 1 FROM user LIMIT 1')).rows.length > 0;
}

/**
 * Writes a whole copy of the database file to `backups/<name>` beside it, over an older one of that name.
 * It reads one moment of the database, so people may go on working. Throws, leaving nothing behind, when it cannot.
 * `stillWanted` is asked before the finished copy takes its name.
 */
export async function copyDatabase(client: Client, name: string, stillWanted: () => Promise<boolean> = () => Promise.resolve(true)): Promise<void> {
  const backups = await backupsFolder(client);
  if (backups === null) return;
  // For the server's own user only: a copy holds password hashes and signed-in sessions.
  await mkdir(backups, { recursive: true, mode: 0o700 });

  const { rows } = await client.execute('SELECT page_count * page_size AS bytes FROM pragma_page_count, pragma_page_size');
  const needed = Number(rows[0]?.['bytes']) + RESERVE_BYTES;
  const free = await freeBytes(backups);
  if (free < needed) throw new Error(`There is no room in ${backups}: ${megabytes(needed)} must be free, and ${megabytes(free)} is.`);

  // Apart until it is whole, so one cut short never passes for a copy.
  const unfinished = await mkdtemp(path.join(backups, 'unfinished-'));
  try {
    const file = path.join(unfinished, name);
    await client.execute({ sql: 'VACUUM INTO ?', args: [file] });
    // SQLite leaves a copy to the system's cache, which a power cut empties.
    const handle = await open(file, 'r+');
    try {
      await handle.sync();
    } finally {
      await handle.close();
    }
    if (await stillWanted()) await rename(file, path.join(backups, name));
  } finally {
    await rm(unfinished, { recursive: true, force: true });
  }
}
