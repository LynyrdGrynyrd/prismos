import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

/** `npm run build:mcp`: the MCP server as one file that runs on Node alone (docs/mcp.md). */
export default defineConfig({
  publicDir: false,
  resolve: { alias: { '@': path.dirname(fileURLToPath(import.meta.url)) } },
  ssr: { noExternal: true },
  build: {
    ssr: 'composition/mcp/cli.ts',
    outDir: 'dist',
    target: 'node22',
    minify: false,
    // The Apache and MIT packages in the file ask for their licences to travel with it.
    license: { fileName: 'prismos-mcp-licenses.md' },
    rolldownOptions: { output: { entryFileNames: 'prismos-mcp.mjs', codeSplitting: false } },
  },
});
