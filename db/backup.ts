import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, open, readdir, rename, rm, statfs } from 'node:fs/promises';
import path from 'node:path';
import type { Client } from '@libsql/client';
import { getDbClient } from './client';

/** How many daily copies stay, and as many made before all data was replaced. */
const KEPT = 14;
const HOUR_MS = 60 * 60 * 1000;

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

/** Whether the database's disk is about to refuse saves. */
export async function isDiskNearlyFull(client: Client): Promise<boolean> {
  const folder = await databaseFolder(client);
  return folder !== null && (await freeBytes(folder)) < RESERVE_BYTES;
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

/** On globalThis: Next bundles the server's start apart from its routes, and each would have its own module variable. */
const shared = globalThis as typeof globalThis & { copiesFailedInARow?: number };

/** Whether the last two copies both failed. `/api/ready` says so, since a line in the log may go unread. */
export function copiesFail(): boolean {
  return (shared.copiesFailedInARow ?? 0) >= 2;
}

/** Makes a copy that nothing waits for: a failure is logged and stops nothing else. */
async function copyOrLog(client: Client, kind: 'daily' | 'before-replace', stamp: string, isWanted: (folder: string) => Promise<boolean>): Promise<void> {
  try {
    const folder = await backupsFolder(client);
    if (folder === null || !(await isWanted(folder))) return;
    await copyDatabase(client, `${kind}-${stamp}.db`);
    const oldestFirst = (await readdir(folder)).filter((name) => name.startsWith(`${kind}-`)).sort();
    await Promise.all(oldestFirst.slice(0, -KEPT).map((name) => rm(path.join(folder, name), { force: true })));
    shared.copiesFailedInARow = 0;
  } catch (error) {
    shared.copiesFailedInARow = (shared.copiesFailedInARow ?? 0) + 1;
    console.error(`[backup] No copy of the database was made (${kind}, ${shared.copiesFailedInARow} in a row).`, error instanceof Error ? error.message : String(error));
  }
}

async function copyToday(client: Client): Promise<void> {
  const today = new Date().toISOString().slice(0, 10);
  await copyOrLog(client, 'daily', today, async (folder) => {
    if (existsSync(path.join(folder, `daily-${today}.db`))) return false;
    // A server started by mistake on an empty database would push out the copies of the real one.
    return hasAccounts(client);
  });
}

/** Copies the database once a day, from now on. Called once, as the server starts. */
export async function keepDailyCopies(): Promise<void> {
  const client = getDbClient();
  if (!client || client.protocol !== 'file') return;
  await copyToday(client);
  // Each hour, so a copy that failed is soon tried again.
  setInterval(() => void copyToday(client), HOUR_MS).unref();
}

/** Copies the database before every record in it is replaced. */
export async function copyBeforeReplace(): Promise<void> {
  const client = getDbClient();
  if (client) await copyOrLog(client, 'before-replace', new Date().toISOString().replace(/[:.]/g, '-'), () => Promise.resolve(true));
}
