import { NextResponse } from 'next/server';

/** A Zod schema, duck-typed as in db-codec/codec.ts. */
interface BodySchema<T> {
  safeParse(data: unknown): { success: true; data: T } | { success: false; error: { issues: readonly { path: readonly PropertyKey[] }[] } };
}

/**
 * Reads a DAL write route's JSON body and parses it with the record's schema (X-06). A body that
 * is not JSON, or one the schema rejects, gets a 400 naming the failing fields, never their values.
 */
export async function parseBody<T>(req: Request, schema: BodySchema<T>): Promise<{ data: T } | { error: NextResponse }> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return { error: NextResponse.json({ error: 'The request body is not JSON.' }, { status: 400 }) };
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    return {
      error: NextResponse.json(
        { error: 'The request body is not a valid record.', paths: parsed.error.issues.map((issue) => issue.path.map(String).join('.')) },
        { status: 400 },
      ),
    };
  }
  return { data: parsed.data };
}
