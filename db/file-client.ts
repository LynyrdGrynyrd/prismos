import type { Client, InArgs, InStatement, ResultSet, TransactionMode } from '@libsql/client';

/** How long a write waits for another process that is writing the same file, before SQLITE_BUSY. */
const BUSY_TIMEOUT_MS = 5_000;

async function setUpConnection(client: Client): Promise<void> {
  // First, so the settings after it wait for a writer too.
  await client.execute(`PRAGMA busy_timeout = ${BUSY_TIMEOUT_MS}`);
  await client.execute('PRAGMA foreign_keys = ON');
  await client.execute('PRAGMA synchronous = NORMAL');
}

/**
 * A database file's client with every connection set up and one transaction open at a time.
 *
 * libsql gives its connection to each transaction and opens a bare one for what comes next, so the
 * settings are made again for that one. Its calls block the process: a write made while this
 * process has a transaction open would hold up the commit it waits for, so it queues here instead.
 * Inside a transaction, use the transaction: a call on the client would wait for it to end.
 */
export function fileClient(client: Client): Client {
  /** Settles when no transaction is open and the connection in use is set up. */
  let ready: Promise<void> = setUpConnection(client).then(async () => {
    await client.execute('PRAGMA journal_mode = WAL');
  });
  // Every call awaits `ready` and reports its failure; this only keeps one without a call from ending the process.
  ready.catch(() => undefined);

  const whenReady = async <T>(call: () => Promise<T>): Promise<T> => {
    await ready;
    return call();
  };

  return {
    execute: (statement: InStatement, args?: InArgs): Promise<ResultSet> =>
      whenReady(() => (typeof statement === 'string' ? client.execute(statement, args) : client.execute(statement))),
    batch: (statements, mode) => whenReady(() => client.batch(statements, mode)),
    migrate: (statements) => whenReady(() => client.migrate(statements)),
    executeMultiple: (statements) => whenReady(() => client.executeMultiple(statements)),
    sync: () => whenReady(() => client.sync()),
    transaction: async (mode?: TransactionMode) => {
      const before = ready;
      let end: () => void = () => undefined;
      // Whatever `before` came to: a connection that could not be set up fails the calls after this one too.
      ready = new Promise((resolve) => {
        end = () => resolve(before);
      });
      ready.catch(() => undefined);
      try {
        await before;
        const transaction = await client.transaction(mode);
        await setUpConnection(client).catch((error: unknown) => {
          transaction.close();
          throw error;
        });
        return {
          execute: (statement) => transaction.execute(statement),
          batch: (statements) => transaction.batch(statements),
          executeMultiple: (statements) => transaction.executeMultiple(statements),
          commit: async () => {
            // A commit that fails leaves it open; Drizzle rolls it back, which ends it.
            await transaction.commit();
            end();
          },
          rollback: async () => {
            try {
              await transaction.rollback();
            } finally {
              end();
            }
          },
          close: () => {
            transaction.close();
            end();
          },
          get closed() {
            return transaction.closed;
          },
        };
      } catch (error) {
        end();
        throw error;
      }
    },
    close: () => client.close(),
    reconnect: () => client.reconnect(),
    get closed() {
      return client.closed;
    },
    protocol: client.protocol,
  };
}
