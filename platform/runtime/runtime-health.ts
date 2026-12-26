import packageJson from '@/package.json';
import { isDbMode } from '@/platform/runtime/env-check';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';

function safeGitSha() {
  const sha =
    process.env.VERCEL_GIT_COMMIT_SHA ??
    process.env.GIT_SHA ??
    process.env.NEXT_PUBLIC_GIT_SHA ??
    null;

  if (!sha) return null;
  return /^[a-f0-9]{7,40}$/i.test(sha) ? sha : null;
}

export function getRuntimeHealth(status: 'ok' | 'ready' | 'not-ready') {
  return {
    status,
    app: 'prismos',
    version: packageJson.version,
    gitSha: safeGitSha(),
    mode: isDbMode() ? 'db' : 'localStorage',
    authEnabled: isAuthEnabled(),
    nodeEnv: process.env.NODE_ENV ?? 'development',
    timestamp: new Date().toISOString(),
  };
}

/**
 * What /api/ready says. In DB mode the server is ready while its database answers and has room for a save;
 * `problem` says which of the two is wrong. Failing backups are named but leave it ready: people can work.
 */
export async function getReadiness() {
  if (!isDbMode()) return getRuntimeHealth('ready');
  // Imported only in DB mode: both load libsql's native binary.
  const { getDbClient } = await import('@/db/client');
  const { copiesFail, isDiskNearlyFull } = await import('@/db/backup');
  const backups = copiesFail() ? 'failing' : 'ok';
  try {
    const client = getDbClient();
    // A table, since SELECT 1 alone would not read the file.
    await client?.execute('SELECT id FROM user LIMIT 1');
    if (client && (await isDiskNearlyFull(client))) return { ...getRuntimeHealth('not-ready'), problem: "The database's disk is nearly full.", backups };
  } catch {
    // The answer reports it. A log line would come with every check, every few seconds.
    return { ...getRuntimeHealth('not-ready'), problem: 'The database does not answer.', backups };
  }
  return { ...getRuntimeHealth('ready'), backups };
}
