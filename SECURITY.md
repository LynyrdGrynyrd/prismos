# Security

## Report a problem

Please don't open a public issue for a security problem. Use [private vulnerability reporting](https://github.com/LynyrdGrynyrd/prismos/security/advisories/new): only the maintainer sees it. If that page isn't available, open an issue that asks for a private way to report, without any details.

Say which version you run (`/api/health` shows it), browser or team mode, and the steps that show the problem. Leave out real project data and real tokens.

## Supported versions

Only the newest version gets fixes. Update before you report, if you can.

## What to expect

- **Browser mode** keeps all data in your browser. There are no accounts, and the server never receives your projects.
- **Team mode** (accounts and a shared database) is an experimental preview. [docs/self-hosting.md](docs/self-hosting.md) says what it protects and what the person who runs the server must do: HTTPS, a proxy in front, backups.
- **API tokens** act for the member who made them, as far as that member's role goes. A leaked one reads the portfolio, and one made with "Read and change" can also add ideas, risks and AI scores and change a project's facts, up to 100 changes a day, until it is revoked in Settings, API. [docs/mcp.md](docs/mcp.md) says what an AI agent can do with one, and how to undo it.
