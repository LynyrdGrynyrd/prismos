import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { twoFactor } from 'better-auth/plugins/two-factor';
import { passkey } from '@better-auth/passkey';
import { getDb } from '@/db/client';

const db = getDb();

const url = process.env.BETTER_AUTH_URL ? new URL(process.env.BETTER_AUTH_URL) : null;

export const auth = db
  ? betterAuth({
      secret: process.env.BETTER_AUTH_SECRET!,
      baseURL: process.env.BETTER_AUTH_URL!,
      database: drizzleAdapter(db, { provider: 'sqlite' }),
      emailAndPassword: { enabled: true },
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
          rpID: url?.hostname ?? 'localhost',
          rpName: 'PrismOS',
        }),
        twoFactor({ issuer: 'PrismOS' }),
      ],
    })
  : null;
