import { betterAuth } from 'better-auth';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { twoFactor } from 'better-auth/plugins/two-factor';
import { passkey } from '@better-auth/passkey';
import { count } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { user } from '@/db/schema';
import { leaveOutValues } from '@/db/query-error';
import { readAuthUrl } from '@/platform/runtime/env-check';
import { INVITE_HEADER } from './invite-header';
import { claimInvite, findOpenInvite, recordInviteUser } from './invites';
import { PASSWORD_MIN } from './password';
import { generateBackupCodes } from './backup-codes';

const db = getDb();

// DB mode stops here without a usable public URL; passkeys are bound to its host.
const url = db ? readAuthUrl() : null;
const trustedIpHeader = process.env.PRISMOS_TRUSTED_IP_HEADER?.trim();

export const auth = db && url
  ? betterAuth({
      secret: process.env.BETTER_AUTH_SECRET!,
      baseURL: url.origin,
      database: drizzleAdapter(db, { provider: 'sqlite' }),
      emailAndPassword: { enabled: true, minPasswordLength: PASSWORD_MIN, revokeSessionsOnPasswordReset: true },
      // A password link's token is stored as a hash (createPasswordLink, platform/auth/members.ts), so a copy of
      // the database holds no link that works.
      verification: { storeIdentifier: { default: 'plain', overrides: { 'reset-password:': 'hashed' } } },
      // Limits live in the database, so every instance on it counts the same attempts. The
      // client's address is read from PRISMOS_TRUSTED_IP_HEADER, the header the proxy in front sets;
      // unset, Better Auth reads a single-address x-forwarded-for, as it did before. A shared limit
      // for every client would let anyone lock all sign-ins out. get-session is never limited: the
      // proxy reads it for every page and prefetch, and a 429 there reads as signed out. /reset-password
      // is public and sets a password, so it takes the limit Better Auth gives sign-in.
      rateLimit: { enabled: true, storage: 'database', customRules: { '/get-session': false, '/reset-password': { window: 10, max: 3 } } },
      ...(trustedIpHeader ? { advanced: { ipAddress: { ipAddressHeaders: [trustedIpHeader] } } } : {}),
      // A failed query's error holds the row, a password hash included, and both Better Auth's log and
      // its router's would write it out.
      logger: {
        log: (level, message, ...details) => {
          details.forEach(leaveOutValues);
          console[level](`[auth] ${message}`, ...details);
        },
      },
      onAPIError: {
        onError: (error) => {
          leaveOutValues(error);
          // The router logs any other failure itself.
          if (error instanceof APIError && error.status === 'INTERNAL_SERVER_ERROR') console.error('[auth] A request failed.', error);
        },
      },
      hooks: {
        // Once there is an account, sign-up without an open invite ends here, before Better Auth looks
        // the email up: its answer would say who has an account. The hook below still claims the invite.
        before: createAuthMiddleware(async (context) => {
          if (context.path !== '/sign-up/email') return;
          const [row] = await db.select({ n: count() }).from(user);
          if (row?.n === 0) return;
          const token = context.headers?.get(INVITE_HEADER);
          if (!token) throw new APIError('FORBIDDEN', { message: 'Sign-up is closed.' });
          if (!(await findOpenInvite(db, token))) throw new APIError('FORBIDDEN', { message: 'This invite is not valid.' });
        }),
      },
      databaseHooks: {
        user: {
          create: {
            // The first account is the owner's (PRISMOS_OWNER_EMAIL) and becomes the director,
            // so whoever reaches a fresh deployment first cannot take it; two sign-ups with that
            // email at once meet the unique email index. After it, an account comes only through a
            // director's invite link: its token arrives in a header, and claiming it is one
            // conditional update, so a link works once. The checks are here, not in the form,
            // because anyone can POST to the endpoint.
            before: async (newUser, context) => {
              const [row] = await db.select({ n: count() }).from(user);
              if (!row) throw new APIError('FORBIDDEN', { message: 'Sign-up is closed.' });
              if (row.n === 0) {
                const owner = process.env.PRISMOS_OWNER_EMAIL?.trim().toLowerCase();
                if (!owner || newUser.email.trim().toLowerCase() !== owner) {
                  throw new APIError('FORBIDDEN', { message: 'Sign-up is closed.' });
                }
                return { data: { ...newUser, role: 'director' } };
              }
              const token = context?.headers?.get(INVITE_HEADER);
              if (!token) throw new APIError('FORBIDDEN', { message: 'Sign-up is closed.' });
              const invite = await claimInvite(db, token);
              if (!invite) throw new APIError('FORBIDDEN', { message: 'This invite is not valid.' });
              return { data: { ...newUser, role: invite.role } };
            },
            // The user exists now; a failure here would leave it without its password, so it is
            // reported and the claim lapses, which opens the invite again (platform/auth/invites.ts).
            after: async (createdUser, context) => {
              const token = context?.headers?.get(INVITE_HEADER);
              if (!token) return;
              try {
                await recordInviteUser(db, token, createdUser.id);
              } catch (error) {
                leaveOutValues(error);
                console.error('[auth] Could not record the user an invite created; the invite opens again in a minute.', error);
              }
            },
          },
        },
      },
      user: {
        additionalFields: {
          role: {
            type: 'string',
            defaultValue: 'viewer',
            input: false,
          },
        },
      },
      plugins: [
        passkey({
          rpID: url.hostname,
          rpName: 'PrismOS',
        }),
        twoFactor({ issuer: 'PrismOS', backupCodeOptions: { customBackupCodesGenerate: generateBackupCodes } }),
      ],
    })
  : null;
