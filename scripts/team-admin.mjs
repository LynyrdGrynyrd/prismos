// Commands for whoever runs the server in team mode. They work on the database file PRISMOS_DB names.
// The Docker image holds this file beside server.js; in the repository, run it as scripts/team-admin.mjs.
import { createReadStream, createWriteStream, existsSync, mkdtempSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { pathToFileURL } from 'node:url';
import { createClient } from '@libsql/client';

/** Every command: what may follow its name, what it does, and the function that does it, given what followed. */
const COMMANDS = {
  backup: { usage: 'backup > copy.db', does: 'Writes a whole copy of the database to standard output. The server may run.', run: backup },
  check: { usage: 'check [copy.db | -]', does: 'Says whether the database, a copy or standard input (-) is whole, and what it holds.', run: check },
  restore: { usage: 'restore < copy.db', does: 'Puts a copy in place of the database, which it keeps under another name. Stop the server first.', run: restore },
};

/** Something the person at the keyboard can put right: its message is all they need to see. */
class Problem extends Error {}

/** The path of the database file. It may not exist yet. */
function databaseFile() {
  const url = process.env.PRISMOS_DB ?? '';
  if (!url.startsWith('file:')) throw new Problem('PRISMOS_DB must name a database file, such as file:/data/prismos.db. The host of a remote database keeps its copies.');
  return path.resolve(decodeURIComponent(url.replace(/^file:(\/\/(localhost)?(?=\/))?/, '').replace(/\?.*$/, '')));
}

/** The database at `file`, which must exist: opening a path that does not would create one. */
function open(file) {
  if (!existsSync(file)) throw new Problem(`There is no database at ${file}.`);
  return createClient({ url: pathToFileURL(file).href, concurrency: 1, timeout: 5000 });
}

/** The `when` of every migration this version knows. */
function knownMigrations() {
  // Beside this file in the image, one folder up in the repository.
  const journal = ['.', '..'].map((up) => path.join(import.meta.dirname, up, 'drizzle/meta/_journal.json')).find((candidate) => existsSync(candidate));
  if (!journal) throw new Problem('The drizzle folder is missing beside this command.');
  return new Set(JSON.parse(readFileSync(journal, 'utf8')).entries.map((entry) => entry.when));
}

/** What the database at `file` holds. Throws a Problem when it could not be restored: damaged, empty, or from a newer version. */
async function contents(file) {
  const client = open(file);
  const values = async (sql) => (await client.execute(sql)).rows.map((row) => row[0]);
  try {
    const found = await values('PRAGMA integrity_check');
    if (found[0] !== 'ok') throw new Problem(`It is not a whole database: ${found[0]}`);
    const tables = await values("SELECT name FROM sqlite_master WHERE type = 'table'");
    const accounts = tables.includes('user') && tables.includes('__drizzle_migrations') ? Number((await values('SELECT COUNT(*) FROM user'))[0]) : 0;
    // SQLite calls this one whole. A plain copy of a running server's file can look so too, since its last changes are in the -wal file.
    if (accounts === 0) throw new Problem('It holds no team data.');
    const known = knownMigrations();
    if (!(await values('SELECT created_at FROM __drizzle_migrations')).every((when) => known.has(Number(when)))) {
      throw new Problem('It comes from a newer version than this one. Start that version first.');
    }
    const projects = Number((await values('SELECT COUNT(*) FROM projects'))[0]);
    return `${counted(accounts, 'account')} and ${counted(projects, 'project')}`;
  } catch (error) {
    if (['SQLITE_NOTADB', 'SQLITE_CORRUPT'].includes(error.code)) throw new Problem(`It is not a whole database: ${error.message}`);
    throw error;
  } finally {
    client.close();
  }
}

const counted = (n, what) => `${n} ${what}${n === 1 ? '' : 's'}`;

/** Runs `work` with a folder that is gone afterwards. */
async function withFolder(work) {
  const folder = mkdtempSync(path.join(tmpdir(), 'team-admin-'));
  try {
    return await work(folder);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

async function readInput(file) {
  if (process.stdin.isTTY) throw new Problem('The copy is read from standard input: add < and the name of its file.');
  await pipeline(process.stdin, createWriteStream(file, { mode: 0o600, flush: true }));
}

async function backup() {
  if (process.stdout.isTTY) throw new Problem('The copy goes to standard output: add > and a name for its file.');
  const client = open(databaseFile());
  await withFolder(async (folder) => {
    const copy = path.join(folder, 'copy.db');
    await client.execute({ sql: 'VACUUM INTO ?', args: [copy] });
    const held = await contents(copy);
    await pipeline(createReadStream(copy), process.stdout);
    console.error(`Backed up ${held}.`);
  });
}

async function check(source) {
  await withFolder(async (folder) => {
    const file = source === '-' ? path.join(folder, 'copy.db') : (source ?? databaseFile());
    if (source === '-') await readInput(file);
    console.log(`It is whole: ${await contents(file)}.`);
  });
}

async function restore() {
  const file = databaseFile();
  // On the same disk, so it takes the database's place in one step.
  const incoming = `${file}.restoring`;
  const clear = () => ['', '-wal', '-shm', '-journal'].forEach((end) => rmSync(incoming + end, { force: true }));
  clear();
  try {
    await readInput(incoming);
    const held = await contents(incoming).catch((error) => {
      throw error instanceof Problem ? new Problem(`Nothing was restored. ${error.message}`) : error;
    });
    const kept = existsSync(file) ? await setAside(file) : null;
    renameSync(incoming, file);
    console.log(`Restored ${held}.${kept === null ? '' : ` The database it replaced is now ${kept}`}`);
  } finally {
    clear();
  }
}

/** Renames the database, with every change in it, and answers its new path. */
async function setAside(file) {
  try {
    // Moves the last changes from the -wal file into the database. It needs the database to itself.
    await open(file).execute('PRAGMA journal_mode = DELETE');
  } catch (error) {
    if (error.code === 'SQLITE_BUSY') throw new Problem('The server is still running on this database. Stop it, then restore.');
    // A damaged database may be why a copy is going in. It keeps the files beside it, which hold its last changes.
    console.error(`The database could not be read (${error.message}). It is kept as it is.`);
  }
  const kept = `${file.replace(/\.db$/, '')}-replaced-${new Date().toISOString().replace(/[:.]/g, '-')}.db`;
  for (const end of ['-wal', '-shm', '']) if (existsSync(file + end)) renameSync(file + end, kept + end);
  return kept;
}

const [name = '', ...rest] = process.argv.slice(2);
try {
  if (!Object.hasOwn(COMMANDS, name)) {
    throw new Problem(['Commands:', ...Object.values(COMMANDS).map(({ usage, does }) => `  ${usage.padEnd(22)}${does}`)].join('\n'));
  }
  await COMMANDS[name].run(...rest);
} catch (error) {
  console.error(error instanceof Problem ? error.message : error);
  process.exitCode = 1;
}
