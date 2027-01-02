import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import * as z from '@/shared/lib/zod';
import { BROWSER_FORMAT, DATA_FORMAT, isNewerBrowserFormat, isNewerFormat } from '../data-format';
import { ReplaceAllSnapshotSchema } from '../replace-all-snapshot';

/** Every key a stored record may hold, at any depth: "projects[].financials.devCost". */
function fieldPaths(node: unknown, path = ''): string[] {
  if (typeof node !== 'object' || node === null) return [];
  if (Array.isArray(node)) return node.flatMap((part) => fieldPaths(part, path));
  return Object.entries(node).flatMap(([key, part]) => {
    if (key === 'properties') return Object.entries(part as object).flatMap(([field, inner]) => [`${path}.${field}`, ...fieldPaths(inner, `${path}.${field}`)]);
    return fieldPaths(part, key === 'items' ? `${path}[]` : path);
  });
}

describe('DATA_FORMAT', () => {
  // An older build drops the fields it does not know. It can only refuse to when the version says they are there.
  it('is raised when a stored field joins or goes: then put the new digest here', () => {
    const paths = [...new Set(fieldPaths(z.toJSONSchema(ReplaceAllSnapshotSchema, { unrepresentable: 'any' })))].sort();
    expect(paths).toContain('.projects[].prismEvaluations[].raters[].userId');
    const fields = createHash('sha256').update(paths.join('\n')).digest('hex').slice(0, 12);
    expect({ format: DATA_FORMAT, fields }).toEqual({ format: '1.14.0', fields: 'ab5918dd762e' });
  });

  it('is never ahead of the browser format, or an older tab would save over the new field', () => {
    expect(BROWSER_FORMAT).toBe('1.14.0');
    expect(isNewerBrowserFormat(DATA_FORMAT)).toBe(false);
    expect(isNewerBrowserFormat('1.14.1')).toBe(false);
    expect(isNewerBrowserFormat('1.15.0')).toBe(true);
  });

  it('is behind a later major or minor version, not a later patch', () => {
    expect(['1.14.0', '1.14.9', '1.13.0', '1.13.9', '1.12.0', '1.12.9', '1.11.0', '1.11.9', '1.10.0', '1.9.9', '1.7.0', '0.9.0'].filter(isNewerFormat)).toEqual([]);
    expect(['1.15.0', '1.16.0', '2.0.0'].filter(isNewerFormat)).toHaveLength(3);
  });
});
