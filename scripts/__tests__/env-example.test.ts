import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const example = readFileSync('.env.example', 'utf8');

// Docker Compose takes a comment after the equals sign as the value.
it('gives values that carry no comment', () => {
  expect(example.split('\n').filter((line) => /^#? ?[A-Z_]+=.*\s#/.test(line))).toEqual([]);
});

// One that is only in the guide's command line is gone at the next `docker compose up`.
it('names every variable docker-compose.yml reads', () => {
  const read = [...readFileSync('docker-compose.yml', 'utf8').matchAll(/\$\{([A-Z_]+)/g)].map((match) => match[1]);
  expect(read).toContain('DOMAIN');
  expect(read.filter((name) => !new RegExp(`^(# )?${name}=`, 'm').test(example))).toEqual([]);
});
