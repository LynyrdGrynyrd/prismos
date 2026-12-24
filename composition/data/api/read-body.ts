import { NextResponse } from 'next/server';

/** One record: a project with its evaluations and pasted AI runs is the largest. */
export const RECORD_BODY_LIMIT = 2 * 1024 * 1024;
/** An idea, which any member may submit: text and a few tags. */
export const IDEA_BODY_LIMIT = 32 * 1024;
/** Every shared record at once. */
export const REPLACE_ALL_BODY_LIMIT = 30 * 1024 * 1024;
/** A sign-in or a passkey; anyone may send these, signed in or not. */
export const AUTH_BODY_LIMIT = 64 * 1024;

/**
 * A request's body, or a 413 once it is over `limit` bytes: by the length it declares, before any of
 * it is read, or while reading, since a client may declare none or a false one.
 */
export async function readBody(req: Request, limit: number): Promise<{ bytes: Buffer<ArrayBuffer> } | { error: NextResponse }> {
  const tooLarge = () => ({ error: NextResponse.json({ error: 'The request body is too large.' }, { status: 413 }) });
  if (Number(req.headers.get('content-length')) > limit) return tooLarge();
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = req.body?.getReader();
  for (let part = await reader?.read(); part && !part.done; part = await reader?.read()) {
    size += part.value.byteLength;
    if (size > limit) {
      await reader?.cancel();
      return tooLarge();
    }
    chunks.push(part.value);
  }
  return { bytes: Buffer.concat(chunks) };
}
