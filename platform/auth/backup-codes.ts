import { randomInt } from 'node:crypto';

// One case and no characters that look alike (0/o, 1/l/i): the codes are read off paper and typed back (D-26).
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

/** Ten two-factor backup codes in Better Auth's shape, "xxxxx-xxxxx", from a crypto-random source. */
export function generateBackupCodes(): string[] {
  return Array.from({ length: 10 }, () => {
    const code = Array.from({ length: 10 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
    return `${code.slice(0, 5)}-${code.slice(5)}`;
  });
}
