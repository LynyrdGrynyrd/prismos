# Contributing

Open an issue first for anything bigger than a fix. For a security problem, see [SECURITY.md](SECURITY.md) instead.

## Set up

You need Node 22.22 or newer (`package.json` lists the versions).

```bash
npm ci
npm run dev
```

## Before a pull request

1. Read [AGENTS.md](AGENTS.md). It is the guide for people and agents: the rules that protect the numbers, the module layout and the code rules.
2. Add a test that fails without your change.
3. Run `npm run verify` (lint, types, unit tests and the build), and `npm run test:e2e` when a screen, saving or sign-in changes.
4. Work on a branch off `main`, with conventional commits (`feat:`, `fix:`, `docs:`).

A formula needs its source: name the paper in the code, and keep the worked example's test.

A new dependency needs an MIT-compatible license and a line in [the dependency audit](docs/architecture/dependency-audit.md).

By contributing you agree that your work is published under the [MIT license](LICENSE).
