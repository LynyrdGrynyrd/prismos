// Commands for whoever runs the server in team mode. They work on the database file PRISMOS_DB names.
// The Docker image holds this file beside server.js; in the repository, run it as scripts/team-admin.mjs.
import { createHash, randomBytes, randomUUID } from 'node:crypto';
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
  people: { usage: 'people', does: 'Lists the accounts: email, role, and whether two-factor is on.', run: people },
  'password-link': { usage: 'password-link <email>', does: 'Makes a link that sets a new password once, within 24 hours.', run: passwordLink },
  'two-factor-off': { usage: 'two-factor-off <email>', does: 'Turns off two-factor sign-in, for someone who lost the phone and the backup codes.', run: twoFactorOff },
  'make-director': { usage: 'make-director <email>', does: 'Makes someone a director, for a team whose director is gone.', run: makeDirector },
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
    const kept = await setAside(file);
    renameSync(incoming, file);
    console.log(`Restored ${held}.${kept === null ? '' : ` The database it replaced is now ${kept}`}`);
  } finally {
    clear();
  }
}

/** Renames the database, with every change in it, and answers its new path; null when there was none. */
async function setAside(file) {
  const existed = existsSync(file);
  if (existed) {
    try {
      // Moves the last changes from the -wal file into the database. It needs the database to itself.
      await open(file).execute('PRAGMA journal_mode = DELETE');
    } catch (error) {
      if (error.code === 'SQLITE_BUSY') throw new Problem('The server is still running on this database. Stop it, then restore.');
      // A damaged database may be why a copy is going in. It keeps the files beside it, which hold its last changes.
      console.error(`The database could not be read (${error.message}). It is kept as it is.`);
    }
  }
  // Also when only the files beside it are left, as when someone deleted the database by hand: SQLite
  // would play that -wal file into the restored one and damage it.
  const kept = `${file.replace(/\.db$/, '')}-replaced-${new Date().toISOString().replace(/[:.]/g, '-')}.db`;
  for (const end of ['-wal', '-shm', '']) if (existsSync(file + end)) renameSync(file + end, kept + end);
  return existed ? kept : null;
}

/** Runs `work` on the database in use, which the server may have open too. */
async function withDatabase(work) {
  const client = open(databaseFile());
  try {
    return await work(client);
  } finally {
    client.close();
  }
}

/** Runs `work` with the account that has this email. */
async function withAccount(email, work) {
  if (!email) throw new Problem('Give the email of the account after the command. people lists them.');
  return withDatabase(async (client) => {
    // Better Auth stores an email in lower case.
    const { rows } = await client.execute({ sql: 'SELECT id, email FROM user WHERE email = ?', args: [email.toLowerCase()] });
    if (!rows[0]) throw new Problem(`No account has the email ${email}. people lists them.`);
    return work(client, rows[0]);
  });
}

async function people() {
  await withDatabase(async (client) => {
    const { rows } = await client.execute('SELECT email, role, twoFactorEnabled FROM user ORDER BY createdAt');
    for (const { email, role, twoFactorEnabled } of rows) console.log(`${email}  ${role}${twoFactorEnabled ? '  two-factor on' : ''}`);
  });
}

// The three below do what platform/auth/members.ts does for a director, whose code the image holds only
// inside the server's bundle. A test runs them against it.

async function passwordLink(email) {
  const url = process.env.BETTER_AUTH_URL;
  if (!url) throw new Problem('BETTER_AUTH_URL must be set, as it is for the server: the link starts with it.');
  await withAccount(email, async (client, account) => {
    const token = randomBytes(32).toString('base64url');
    const stored = createHash('sha256').update(`reset-password:${token}`).digest('base64url');
    const now = Date.now();
    const expiresAt = now + 24 * 60 * 60 * 1000;
    await client.batch(
      [
        { sql: "DELETE FROM verification WHERE value = ? AND id LIKE 'password-link:%'", args: [account.id] },
        {
          sql: 'INSERT INTO verification (id, identifier, value, expiresAt, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?)',
          args: [`password-link:server:${randomUUID()}`, stored, account.id, expiresAt, now, now],
        },
      ],
      'write',
    );
    console.log(`${url.replace(/\/+$/, '')}/reset-password?token=${token}`);
    console.log(`Send it to ${account.email} privately: whoever opens it sets the password. It works once, until ${new Date(expiresAt).toUTCString()}.`);
  });
}

async function twoFactorOff(email) {
  await withAccount(email, async (client, account) => {
    await client.batch(
      [
        { sql: 'DELETE FROM twoFactor WHERE userId = ?', args: [account.id] },
        { sql: 'UPDATE user SET twoFactorEnabled = 0, updatedAt = ? WHERE id = ?', args: [Date.now(), account.id] },
      ],
      'write',
    );
    console.log(`${account.email} signs in with the password alone now.`);
  });
}

async function makeDirector(email) {
  await withAccount(email, async (client, account) => {
    await client.execute({ sql: "UPDATE user SET role = 'director', updatedAt = ? WHERE id = ?", args: [Date.now(), account.id] });
    console.log(`${account.email} is a director now.`);
  });
}

const [name = '', ...rest] = process.argv.slice(2);
try {
  if (!Object.hasOwn(COMMANDS, name)) {
    throw new Problem(['Commands:', ...Object.values(COMMANDS).map(({ usage, does }) => `  ${usage.padEnd(24)}${does}`)].join('\n'));
  }
  await COMMANDS[name].run(...rest);
} catch (error) {
  console.error(error instanceof Problem ? error.message : error);
  process.exitCode = 1;
}
