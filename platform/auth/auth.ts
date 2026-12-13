import { betterAuth } from 'better-auth';
import { APIError } from 'better-auth/api';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { twoFactor } from 'better-auth/plugins/two-factor';
import { passkey } from '@better-auth/passkey';
import { count } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { user } from '@/db/schema';
import { readAuthUrl } from '@/platform/runtime/env-check';

const db = getDb();

// DB mode stops here without a usable public URL (X-06); passkeys are bound to its host.
const url = db ? readAuthUrl() : null;
const trustedIpHeader = process.env.PRISMOS_TRUSTED_IP_HEADER?.trim();

export const auth = db && url
  ? betterAuth({
      secret: process.env.BETTER_AUTH_SECRET!,
      baseURL: url.origin,
      database: drizzleAdapter(db, { provider: 'sqlite' }),
      emailAndPassword: { enabled: true },
      // Limits live in the database, so every instance on it counts the same attempts (X-06). The
      // client's address is read from PRISMOS_TRUSTED_IP_HEADER, the header the proxy in front sets;
      // unset, Better Auth reads a single-address x-forwarded-for, as it did before. A shared limit
      // for every client would let anyone lock all sign-ins out.
      rateLimit: { enabled: true, storage: 'database' },
      ...(trustedIpHeader ? { advanced: { ipAddress: { ipAddressHeaders: [trustedIpHeader] } } } : {}),
      databaseHooks: {
        user: {
          create: {
            // Invites are not built (the invites route answers 501), so only the first account may
            // sign up, and it becomes the director who runs the deployment. It must be the owner's
            // (PRISMOS_OWNER_EMAIL, X-06), so whoever reaches a fresh deployment first cannot take it;
            // two sign-ups with that email at once meet the unique email index. The check is here,
            // not in the form, because anyone can POST to the endpoint.
            before: async (newUser) => {
              const [row] = await db.select({ n: count() }).from(user);
              const owner = process.env.PRISMOS_OWNER_EMAIL?.trim().toLowerCase();
              if (!row || row.n > 0 || !owner || newUser.email.trim().toLowerCase() !== owner) {
                throw new APIError('FORBIDDEN', { message: 'Sign-up is closed.' });
              }
              return { data: { ...newUser, role: 'director' } };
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
        twoFactor({ issuer: 'PrismOS' }),
      ],
    })
  : null;
