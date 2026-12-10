import fs from 'node:fs';
import path from 'node:path';

const RESEARCH = path.resolve(__dirname, '../../docs/research');
const index = fs.readFileSync(path.join(RESEARCH, 'index.md'), 'utf8');
const links = [...index.matchAll(/\]\(([^)#\s]+)\)/g)]
  .map((match) => match[1])
  .filter((link) => link !== undefined);

describe('docs/research/index.md', () => {
  it('links only to files that exist', () => {
    expect(links.length).toBeGreaterThan(30);
    expect(links.filter((link) => !fs.existsSync(path.join(RESEARCH, link)))).toEqual([]);
  });

  it('lists report 30', () => {
    expect(links).toContain('30-cooper-ai-era-2024-2026.md');
  });
});
