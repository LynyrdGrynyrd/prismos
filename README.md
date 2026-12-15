[![MIT License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

# PrismOS

**An open-source implementation of Dr. Robert G. Cooper's PRISM, ECV and stage-gate process.** Free. MIT-licensed. No account, no database required to start.

PrismOS turns Cooper's published research — the PRISM scoring model (RTM 2025), gate-specific ECV formulas (IEEE EMR 2023), Strategic Buckets (CEK 2001), and the full stage-gate process — into interactive software any innovation team can use. Every Cooper formula in the codebase has a JSDoc citation traceable back to its source paper, surfaced in the UI as a 📖 affordance next to the metric. Where PrismOS extends Cooper (e.g., the Ps lookup-table approximation, EF criterion ESG-scope extension), it says so out loud — see the [knowledge graph](docs/research/knowledge-graph.md).

> The app opens on a fictional specialty-materials portfolio. To check the math line by line against Cooper's published examples, load **Cooper Case Studies** in Settings → Data Management: it holds the Robo-Crop evaluator scores (RTM 2025) and the Robo-Picker ECV ($1,112,500 at Gate 3).

![PrismOS Dashboard](docs/screenshots/prismos-02-dashboard.png)

## Key Features

- **PRISM Scoring** -- Score projects across 7 criteria and 20 sub-factors with Cooper's weighted model. Discrete button inputs (not sliders) for accurate judgment.
- **Gate-Specific ECV** -- Expected Commercial Value calculations that adapt to each gate (1-5), plus two-factor and agile variants.
- **Portfolio Bubble Chart** -- Visualize your entire portfolio by ECV, probability of success, and innovation type.
- **Productivity Index Rankings** -- Rank projects by ECV / resources remaining to optimize constrained budgets.
- **12 Methodology Pages** -- Interactive reference for PRISM, ECV, Strategic Buckets, Gates with Teeth, NPVI, Design Thinking, JTBD, Lean Startup, and more.
- **AI Prompt Generation** -- Generate structured prompts for LLM-assisted project evaluation. Copy to clipboard and paste into any AI tool.
- **Guided Tour** -- Opt-in walkthrough of all major features for new users.
- **Zero Infrastructure** -- Runs entirely in the browser with localStorage by default. No account, no database, no credit card.
- **Optional Self-Hosted Mode (experimental)** -- Opt-in DB+Auth mode (Drizzle ORM + libsql/SQLite, Better Auth). The owner's account first, then others by a director's invite link; see `docs/self-hosting.md`.

## Quick Start

```bash
git clone https://github.com/LynyrdGrynyrd/prismos.git
cd prismos
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Click "Launch App" to explore with pre-loaded demo data based on Cooper's published case studies.

## Deploy Your Own

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/LynyrdGrynyrd/prismos)

One click. Free tier. No configuration needed.

## Tech Stack

| Layer | Technology |
|-|-|
| Framework | Next.js 15 (App Router) |
| Language | TypeScript 5.8+ (strict) |
| State | Zustand 5 + Immer |
| UI | shadcn/ui + Tailwind CSS 4 |
| Charts | Recharts 3 |
| Validation | Zod 4 |
| Testing | Vitest + React Testing Library + vitest-axe |
| Persistence (default) | localStorage (zero-infrastructure) |
| Persistence (opt-in) | Drizzle ORM + libsql / SQLite (Phase 4) |
| Auth (opt-in) | Better Auth + passkeys + TOTP 2FA (Phase 4) |
| Deployment | Vercel (default), Docker + Caddy (self-hosted) |

## Cooper Attribution

PrismOS is based on the published research of Dr. Robert G. Cooper, creator of the stage-gate process and the PRISM (Product Risk and Innovation Success Model) scoring framework. Key sources include:

- Cooper, R.G. (2025). "PRISM: Predicting the Probability of New-Product Success." PDMA kHUB.
- Cooper, R.G. (2023). "Maximizing Productivity in Product Innovation." Research-Technology Management.
- Cooper, R.G. (2024). Portfolio Management for New Products. Various publications.

The Ps (probability of success) conversion used in PrismOS is an approximation based on published validation data. The exact algorithm was not disclosed by Cooper.

## Ps Disclaimer

The PRISM-to-Ps conversion in PrismOS uses a lookup table through 8 points Cooper published in 2025 (3 of them averages) and 3 extrapolated ones, fitted to his examples, never checked against outcomes. This is an approximation -- the exact Ps algorithm has not been disclosed. PrismOS is not affiliated with, endorsed by, or connected to Dr. Robert G. Cooper, Stage-Gate International, or ITONICS.

## License

MIT. See [LICENSE](LICENSE) for details.

## Contributing

See CONTRIBUTING.md (coming soon).
