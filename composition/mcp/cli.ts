import { stat } from 'node:fs/promises';
import path from 'node:path';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { version } from '@/package.json';
import { readExport } from './read-export';
import { portfolioServer } from './server';

// Standard output carries the protocol, so every message to a person goes to standard error.
const place = process.argv[2];
if (place === undefined) {
  console.error('Usage: node prismos-mcp.mjs <a PrismOS export, or the folder you save exports in>');
  process.exit(1);
}
const source = path.resolve(place);
await stat(source).catch(() => {
  console.error(`Nothing is at ${source}.`);
  process.exit(1);
});
serveStdio(() => portfolioServer(() => readExport(source), version));
