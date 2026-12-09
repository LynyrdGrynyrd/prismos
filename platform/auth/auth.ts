import { betterAuth } from 'better-auth';
import { APIError } from 'better-auth/api';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { twoFactor } from 'better-auth/plugins/two-factor';
import { passkey } from '@better-auth/passkey';
import { count } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { user } from '@/db/schema';

const db = getDb();

const url = process.env.BETTER_AUTH_URL ? new URL(process.env.BETTER_AUTH_URL) : null;

export const auth = db
  ? betterAuth({
      secret: process.env.BETTER_AUTH_SECRET!,
      baseURL: process.env.BETTER_AUTH_URL!,
      database: drizzleAdapter(db, { provider: 'sqlite' }),
      emailAndPassword: { enabled: true },
      databaseHooks: {
        user: {
          create: {
            // Invites are not built (the invites route answers 501), so only the first account may
            // sign up, and it becomes the director who runs the deployment. The check is here, not
            // in the form, because anyone can POST to the endpoint.
            before: async (newUser) => {
              const [row] = await db.select({ n: count() }).from(user);
              if (!row || row.n > 0) {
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
          rpID: url?.hostname ?? 'localhost',
          rpName: 'PrismOS',
        }),
        twoFactor({ issuer: 'PrismOS' }),
      ],
    })
  : null;
