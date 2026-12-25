[![MIT License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![CI](https://github.com/LynyrdGrynyrd/prismos/actions/workflows/ci.yml/badge.svg)](https://github.com/LynyrdGrynyrd/prismos/actions/workflows/ci.yml)

# PrismOS

**Run your new-product gate meetings on numbers everyone can check.** Score each project, see what it is worth at its gate, record the decision and print one page. Free, MIT-licensed, no account.

**[Open the live app](https://prism-os.netlify.app)**. It starts with a fictional specialty-materials portfolio, and everything you enter stays in your browser.

![PrismOS dashboard](docs/screenshots/prismos-02-dashboard.png)

PrismOS implements Dr. Robert G. Cooper's published methods: PRISM scoring (RTM 2025), gate-specific Expected Commercial Value (IEEE EMR 2023), Strategic Buckets (2001) and the stage-gate process. Every Cooper formula in the code names its source paper, and the 📖 beside a metric shows it. Where PrismOS goes beyond Cooper, it says so.

## What it does

- **PRISM scoring.** Each rater scores 7 criteria and 20 sub-factors from 1 to 10. The team sees the average and where people disagree.
- **Expected Commercial Value (ECV) by gate.** The formula follows the gate, from Gate 2 to Gate 5. Gate 1 has none: it is too early.
- **Productivity Index (PI).** Ranks projects by ECV per dollar still to be spent.
- **Gate meetings.** Criteria, conditions with an owner and a date, the decision, and a one-page printout.
- **Portfolio.** Strategic buckets, a map of value against chance of success, risks, and what fits a budget.
- **Method pages.** 15 pages on the frameworks, with their sources.
- **No network needed.** Once opened, the app keeps working offline in that browser.

## Run it yourself

```bash
git clone https://github.com/LynyrdGrynyrd/prismos.git
cd prismos
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). There is no database and no key to set up. Node 22.22.2 or a later 22, 24.15 or a later 24, or 26 and up.

To deploy your own copy, point Netlify at a fork (`netlify.toml` is ready), or run the Docker image in [docs/self-hosting.md](docs/self-hosting.md). Releases from 0.6.0 on carry a ready-made image for Intel, AMD and ARM machines.

Claude and other AI agents can answer questions about a portfolio you export: [docs/mcp.md](docs/mcp.md).

**Team mode is an experimental preview.** It adds sign-in, roles and a shared SQLite database. Read [docs/self-hosting.md](docs/self-hosting.md) before you put real data in it.

## Check the math

Load **Cooper Case Studies** in Settings → Data Management. It holds the Robo-Crop evaluator scores (RTM 2025) and the Robo-Picker ECV ($1,112,500 at Gate 3). [docs/reference/prism-formulas.md](docs/reference/prism-formulas.md) has every formula with that worked check.

The PRISM-to-Ps conversion is an approximation. It uses a lookup table through 8 points Cooper published in 2025 (3 of them averages) and 3 extrapolated ones, fitted to his examples and never checked against outcomes. The exact algorithm has not been disclosed.

## Built with

Next.js 16, React 19, TypeScript (strict), Zustand with Immer, Zod 4, Tailwind 4 with shadcn/ui, and Recharts 3. Tested with Vitest and Playwright. Data is saved in the browser's localStorage.

## Contributing

Open an issue first for anything bigger than a fix. [AGENTS.md](AGENTS.md) is the guide to the code for people and agents: the rules that protect the numbers, the module layout, and which checks to run. `npm run verify` runs CI's first job: lint, types, unit tests and the build. CI then runs the browser tests in both modes and the Docker image.

## Sources and affiliation

- Cooper, R.G. (2025). "Predicting New-Product Success." *Research-Technology Management*.
- Cooper, R.G. (2023). "Maximizing Productivity in Product Innovation." PDMA.
- Cooper, R.G., Edgett, S.J. and Kleinschmidt, E.J. (2001). *Portfolio Management for New Products*.

The method pages list the rest. PrismOS is not affiliated with, endorsed by, or connected to Dr. Robert G. Cooper, Stage-Gate International, or ITONICS.

## License

MIT. See [LICENSE](LICENSE).
