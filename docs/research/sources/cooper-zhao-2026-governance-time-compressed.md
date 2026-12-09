# New Product Governance in a Time-Compressed World

- **Authors**: Robert G. Cooper, Xinjin Zhao
- **Date**: August 5, 2026 (kHUB post date)
- **Source**: PDMA Knowledge Hub (kHUB), Body of Knowledge / Product Innovation Process
- **URL**: https://community.pdma.org/knowledgehub/bok/product-innovation-process/new-product-governance-in-a-time-compressed-world

## Summary

Cooper and Zhao (a retired ExxonMobil executive) argue that "Gates should maximize learning velocity rather than optimize investment decisions." They contrast an early US bias toward avoiding false positives with a Chinese, deployment-oriented bias toward avoiding false negatives. They propose Conditional Go as the default gate decision, followed by fast build-and-test loops and dynamic gates watched on a dashboard. This is an opinion piece. Its account of Chinese practice rests partly on Zhao's "direct observations and personal communications with other practitioners" [11].

## Key Findings

### Why gates need to change
- Gate-centric behavior made "project approval" the goal instead of "success in the marketplace." The authors call the result "innovation bureaucracy".
- Decision tools ("probability-adjusted financial models, the project's productivity index, and multi-factor scorecards" [5]) may be near "the practical limits of improving these Go/Kill decisions". The authors cite Kahneman on bias under uncertainty.
- "only 30 percent of projects approved for development actually succeed in the market, worse than the toss of a coin!" [8], from PDMA's 2021 global survey.
- So rely less on predicting correctly upfront and more on "learning rapidly after decisions are made".

### Two biases
- Early US systems: avoid false positives, protect capital through pre-commitment analysis, and reduce uncertainty before scale-up.
- Deployment model (China): avoid false negatives, learn through market exposure, and reduce uncertainty "primarily through iterations and feedback". The authors prefer "time compression" to "speed" [13]. These practices "are also part of 5th Generation Stage-Gate in the West" [12].

### Conditional Go as the default
- Box, "Five changes NP managers should make tomorrow": "Default to Conditional Go." "Replace approval meetings with learning reviews." "Measure learning velocity." "Use AI to accelerate experiments." "Monitor projects continuously via dashboards."
- The gatekeepers' question becomes "is there a good reason not to move ahead?" If there is none, the decision is Conditional Go. Gate time goes to "what do we do next to resolve risks?"
- A Conditional Go comes with feedback loops ("market demos and technical tests") that validate it (Figure 2).
- The article does not say what a condition contains, who owns it, or when it falls due. The term "learning velocity" has no stated measure or formula.

### Dynamic gates
- To avoid the Agile "perpetual-go machine", use real-time gates on "a limited set of metrics": "Go/kill recommendation." "On-time performance." "Economic value to the company (e.g., updated NPV, ROI, or Expected Commercial Value)." "Likelihood of success." "Project Productivity Index (the added value for each additional dollar spent on the project)."
- Gatekeepers "convene gate reviews when signals indicate negative information or heightened risk, not only when the calendar dictates" (Figure 3). No thresholds or bands are given.
- Real-time dashboards exist for sales, finance, supply chain and marketing, but the authors "could find none that provide continuous decision support for NPD (Gartner, 2026)".
- Gates "default to moving ahead with controlled experiments unless strong reasons exist to halt", and teams make design, feature and pricing decisions "within clear strategic guardrails".
- Versions of the stage-gate process exist for capital investments, fundamental research "and even AI adoption-and-deployment projects."

## Relevance to PrismOS

- **G-10 Conditional Go**: primary source for "Default to Conditional Go." The article gives no structure for conditions, so owner, due date and tracking are PrismOS additions.
- **G-11 gate monitor**: the five dashboard metrics, and reviews called on negative signals, map onto monitor signals. No thresholds are shown, so G-11's bands stay PrismOS conventions. The Productivity Index wording ("the added value for each additional dollar spent on the project") is consistent with PrismOS's PI = ECV / `resourcesRemaining` (inferred).
- **S-11 SPARK scorecard and S-12 RAPID track**: the article confirms process versions for "AI adoption-and-deployment projects" but gives no detail.

## Claims to check

Line numbers refer to the source .txt files.

**cooper-2026-ai-powered-stage-gate.md** (41AIPwrd...kHUB.txt)
- AI never votes: "gatekeeper” never has a vote; it serves as an independent," (line 300)
- 50% claim and its blog source: "Leading firms report up to 50 percent reductions in development time" (lines 73-74); reference [2] Innova365 (lines 352-355)
- 2-3 hours: "completes Stage 2 for a typical new product in about 2-3 hours" (lines 207-209)
- Digital twins: "cut development time by 20–50 percent" (line 219)
- Micro-gates: "metrics drift outside predefined bands" (line 293); reference [22] DOI "10.1109/EMR.2026.3660823" (line 442)
- (layout) The "richness, speed, and reliability" quote is split by sidebar text "“Official” 2026 Version" (lines 41-42).

**cooper-2026-smartflo-agentic-example.md** (SG_Agentic_SmartFlo_Example_May_25.txt)
- TPS row: "Total Prediction      71.26     1.50" (line 367)
- Ps row: "80.3%     3.0%   Using the algorithm, a TPS of 71.26 yields a Ps of approximately" (line 372)
- 65 is the concept screen: "Scores of 65 are acceptable; over 80 is very good." (line 157, Table 2 footnote)
- Factor SDs, e.g. "Marketing               5.80      1.30" (line 352); full table at lines 345-366
- One hour: "was completed by AI-INSIGHT and us in one hour!" (line 394)
- (layout) Both Table 7 reason quotes are interleaved with the row labels (lines 367-375). The Table 4 quote breaks at "USD 1.0–" / "2.0 billion" (lines 235-236).

**cooper-brem-2026-stage-gate-agentic-reinventing-npd.md** (AgenticStageGateinPDICooperBremJune_52026.txt)
- TPS: "Total Predicted         74.88  2.04" (line 639)
- Ps: "Probability of         86.7% 6.6%" (line 642)
- Conditional Go: "Go, with focus." (line 645); "The condition attached to this “Go” is that CFH must treat channel access" (lines 648-649)
- Plan at previous gate: "is agreed by the project team and managers at the previous gate" (line 144)
- Two hours and report length: "in about two hours" (line 174); "almost 100 pages" (line 176). Tools: "Source of Supply" (line 192); "Risk Registry" (line 208)
- (layout) "7 factors & 20 / sub-factors" (lines 212-213) and the Ps reason (lines 642-644) are interleaved with row labels.

**cooper-2026-managed-instability.md** (khub/managed-instability...txt)
- "explicit attention at gates to project vulnerability" (line 154)
- "backup technical paths and sources-of-supply" (line 153)
- "may need backup suppliers, alternative materials, and regional sourcing options built in" (line 117)
- "Environmental thinking therefore needs to be deliberately built into the firm’s NP process [34]" (line 133); reference [34] (line 197)
- "the 2026–2036 decade is about adaptation" (line 135)

**cooper-zhao-2026-governance-time-compressed.md** (NewProdGovTimeCompWorldwZhaokHUB2026.txt)
- "Default to Conditional Go." (line 101)
- 30 percent: "only 30 percent of projects" (line 155), continued after the page break: "approved for development actually succeed in the market, worse than the toss of a coin! [8]" (line 160)
- Dashboard metrics: "Project Productivity Index (the added value for each additional dollar spent on the project)" (line 283); full list at lines 279-283
- "is there a good reason not to move ahead?" (line 237)
- "we could find none that provide continuous decision support for NPD (Gartner, 2026)" (lines 299-300)
