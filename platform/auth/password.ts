import * as z from '@/shared/lib/zod';

/** The shortest password an account takes, on the form and on the server. One set before this still signs in. */
export const PASSWORD_MIN = 12;

/** A new password, as every form that sets one checks it. */
export const NewPasswordSchema = z.string().min(PASSWORD_MIN, `Password must be at least ${PASSWORD_MIN} characters`);
