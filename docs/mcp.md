# Ask an AI agent about your portfolio

PrismOS ships an MCP server: one file that lets Claude, or any other app that speaks the Model Context Protocol, read a portfolio you exported and answer with the numbers PrismOS shows. It runs on your computer and changes nothing.

What the agent reads goes to the company that runs its model, so point it only at a portfolio you may share with them.

## Set it up

1. Install [Node.js](https://nodejs.org) 22 or later.
2. Download `prismos-mcp.mjs` from the [latest release](https://github.com/LynyrdGrynyrd/prismos/releases/latest), 0.6.0 or later. Or build it from a clone: `npm install && npm run build:mcp` writes `dist/prismos-mcp.mjs`.
3. In PrismOS, open Settings, Data Management, choose Export JSON, and save the file in a folder.
4. Tell the agent's app where both are. The last argument is the folder, or one file.

Claude Code:

```bash
claude mcp add prismos -- node /path/to/prismos-mcp.mjs /path/to/folder
```

Claude Desktop, in `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "prismos": { "command": "node", "args": ["/path/to/prismos-mcp.mjs", "/path/to/folder"] }
  }
}
```

Given a folder, it reads the newest `prismos-export-*.json` in it for every question. To bring the agent up to date, export again into the same folder.

## What it can answer

| Tool | Answers |
|-|-|
| `portfolio_summary` | Projects by stage and status, total ECV, average chance of success, open risks by band |
| `list_projects` | Every project with its ECV, Productivity Index, rank, PRISM score and next gate; by status or stage |
| `get_project` | One project in full: costs, cash flows, chances, PRISM criteria, brief, charter, risks, gate decisions |
| `list_risks` | The open risks of open projects, most severe first |
| `list_gate_reviews` | Gate decisions with their rationale and conditions, latest first |

A number that does not exist yet is null, with the reason beside it, as on screen. Every answer says when its data was exported.

## For developers

`composition/mcp/portfolio-answers.ts` holds the answers and their schemas, `server.ts` the tools, `read-export.ts` the file and `cli.ts` the start. Every figure comes from the functions the screens use; add no formula here. `e2e/mcp.spec.ts` runs the built file against an export and compares it with the Pipeline page.
