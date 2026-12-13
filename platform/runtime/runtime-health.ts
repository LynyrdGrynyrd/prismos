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

export function getRuntimeHealth(status: 'ok' | 'ready') {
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
