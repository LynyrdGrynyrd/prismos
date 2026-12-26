# Ask an AI agent about your portfolio

Claude, or any other app that speaks the Model Context Protocol (MCP), can read a portfolio and answer with the numbers Pippin shows. In team mode it can also add ideas and risks, with a token made for that.

- **In browser mode**, the free site included, your data is in your browser. The agent reads a file you export, through a small program on your computer, and changes nothing: "Set it up" below.
- **In team mode** the agent reads the team's data itself, with a token: "Team mode" below.

What the agent reads goes to the company that runs its model, so point it only at a portfolio you may share with them.

## Set it up, from an exported file

1. Install [Node.js](https://nodejs.org) 22 or later.
2. Download `pippin-mcp.mjs` from the [latest release](https://github.com/LynyrdGrynyrd/prismos/releases/latest). Or build it from a clone: `npm install && npm run build:mcp` writes `dist/pippin-mcp.mjs`.
3. In Pippin, open Settings, Data Management, choose Export JSON, and save the file in a folder.
4. Tell the agent's app where both are. The last argument is the folder, or one file.

Claude Code:

```bash
claude mcp add pippin -- node /path/to/pippin-mcp.mjs /path/to/folder
```

Claude Desktop, in `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "pippin": { "command": "node", "args": ["/path/to/pippin-mcp.mjs", "/path/to/folder"] }
  }
}
```

Given a folder, it reads the newest `pippin-export-*.json` in it for every question. To bring the agent up to date, export again into the same folder.

## Team mode

A token lets a program read the portfolio as you see it. One made with "Read and change" can also add ideas and, for a director, risks: "What it can change" below. Which of the two it is cannot be changed later. Every member makes their own in Settings, API, where a token is shown once; each works for 30 days, 90 days or a year, up to 60 calls a minute. Revoke it there at any time. Removing a member ends their tokens.

Claude Code:

```bash
claude mcp add --transport http pippin https://pippin.example.com/api/mcp --header "Authorization: Bearer pippin_…"
```

Claude's web, desktop and phone apps add it as a custom connector with the same address and header. They connect from Anthropic's servers, so they reach only a Pippin on the public internet. Claude Code connects from your own computer, so it also reaches one on your own network. On Claude's Team and Enterprise plans an owner adds a custom connector for everyone: the whole organization then reads the portfolio with that one token, whoever made it, so make it one that only reads. Such a token's header cannot be edited later: when it expires, remove the connector and add it again.

Scripts, spreadsheets and BI tools read the same answers as JSON:

```bash
curl -H "Authorization: Bearer pippin_…" https://pippin.example.com/api/v1/projects?status=active
```

| Address | Answers |
|-|-|
| `/api/v1/portfolio` | As `portfolio_summary` |
| `/api/v1/projects`, `?status=` and `?stage=` | As `list_projects` |
| `/api/v1/projects/{id or name}` | As `get_project` |
| `/api/v1/risks` | As `list_risks` |
| `/api/v1/gate-reviews`, `?project=` | As `list_gate_reviews` |
| `POST /api/v1/ideas` | As `add_idea` |
| `POST /api/v1/projects/{id or name}/risks` | As `add_risk`, without `project` |
| `/api/v1/openapi.json` | The description of all of them, for tools that read OpenAPI 3.1; needs no token |

An error is a JSON problem (RFC 9457): 401 for a token that does not work, 404 for a name nobody has, 429 with `Retry-After` past the limit. For a change also 400 for a field that is not valid, 403 for a token that only reads or a role that may not do this, and 409 for something that is there already. Something added answers 201. Within v1 an answer may gain a field and never loses one.

## What it can answer

| Tool | Answers |
|-|-|
| `portfolio_summary` | Projects by stage and status, total ECV, average chance of success, open risks by band |
| `list_projects` | Every project with its ECV, Productivity Index, rank, PRISM score and next gate, and why a killed one was killed; by status or stage |
| `get_project` | One project in full: costs, cash flows, chances, PRISM criteria, brief, charter, risks, gate decisions |
| `list_risks` | The open risks of open projects, most severe first |
| `list_gate_reviews` | Gate decisions with their rationale, conditions and the reason of a Kill, latest first |

`killReason` is `technical`, `market`, `priorities`, `licensed-out` or `spun-out`, and null for a project killed before Pippin asked. A licensed-out or spun-out project keeps the status `killed`.

A number that does not exist yet is null, with the reason beside it, as on screen. Every answer says when its data was exported.

## What it can change

Only in team mode, and only with a token made with "Read and change". The program over an exported file has no such tool.

| Tool | Adds | Takes |
|-|-|-|
| `add_idea` | An idea in the inbox, under the member's own name, for people to review | Any member |
| `add_risk` | An open risk in a project's register | A director |

What a token may do follows the role its member has at that moment. No tool records a gate decision, moves a stage or deletes anything.

- **The same call twice adds nothing twice.** The second answer says `repeated`. An idea or an open risk with the same title is refused too.
- **At most 100 changes a day** by all agents of one member. A viewer or an evaluator may submit 50 ideas a day, by hand and by agent together.
- **Everything an agent added is listed** under "Changed by agents", on the project's page and in Settings, API, with the token's name, the member's and the date. The idea and the risk carry the token's name as well, so name a token after its agent.
- **Undo** on that list takes it out again, for a director. It leaves what somebody has worked on since. An import, sample data, Start Fresh and Clear All empty the list along with the data.

**Text can mislead an agent.** It reads names, descriptions and notes that people typed, and one of them could tell it to add something. Pippin tells the agent to follow only the person it works for, but no server can make sure of that. So give an agent that only answers questions a token that only reads, and look through the list now and then.

## For developers

`composition/mcp/portfolio-answers.ts` holds the answers and their schemas, `server.ts` the tools, `read-export.ts` the file and `cli.ts` the start. In team mode `app/api/mcp/route.ts` serves the same tools and `app/api/v1/` the same answers, both from `composition/public-api/read-portfolio.ts`; `platform/auth/api-tokens.ts` keeps the tokens. What an agent may change is in the same folder, and nothing in `composition/mcp/` may import it (lint checks): `agent-inputs.ts` what it may send, `agent-writes.ts` each change in one transaction with its record, `undo-change.ts` the list and Undo, `write-tools.ts` the tools. Every figure comes from the functions the screens use; add no formula here. `e2e/mcp.spec.ts` runs the built file against an export and compares it with the Pipeline page.
