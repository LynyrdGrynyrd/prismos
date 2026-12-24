import { describe, expect, it } from 'vitest';
import { PROCESS_VARIANT_LABELS } from '../project-labels';

describe('PROCESS_VARIANT_LABELS', () => {
  // The technology-development variant read "Td".
  it('writes the acronyms in capitals', () => {
    expect(PROCESS_VARIANT_LABELS).toMatchObject({ td: 'TD', rapid: 'RAPID' });
  });
});
