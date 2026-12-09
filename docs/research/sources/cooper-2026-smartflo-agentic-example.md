# Winning the New-Product Race to the Market: Stage-Gate Agentic in Action

- **Authors**: Robert G. Cooper
- **Date**: May 2026
- **Source**: Product Development Institute, Business Publications ("A Spotlight Article")
- **URL**: http://www.bobcooper.ca/images/files/articles/6/SG_Agentic_SmartFlo_Example_May_25.pdf

## Summary

Cooper describes a three-stage, three-gate agentic version of the stage-gate process (Figure 1) and works one example. An agent called AI-INSIGHT, built on Perplexity Pro, runs Stage 1 (Build Business Case) for CFH, a US maker of industrial pumps. CFH wants to sell a variable-speed booster pump to mid- to high-rise residential buildings. The agent turns a thin idea into concepts, screens them, runs 13 sub-agents and ends with an AI-PRISM assessment for Gate 2. A longer June 2026 version with Brem reports different numbers for the same case (see cooper-brem-2026-stage-gate-agentic-reinventing-npd.md).

## Key Findings

### Process model
- Five stages become three: building the business case; development and validation; launch and post-launch management (Figure 1, citing Cooper and Brem [16]). Human oversight at the gates focuses on "strategic alignment, risk, and portfolio balance."
- The "compression imperative": as stages get cheap and fast, "decision-making overhead—rather than analysis—becomes the primary bottleneck."

### Concept screen at Gate 1 (not AI-PRISM)
- The agent generates 10 concepts from the idea; Table 1 shows five.
- It scores each concept 0–10 on eight weighted, non-financial criteria, using a model that "had been developed by AI". The weights are not shown.
- Table 2 (top 5 of 10, total /100): C7 Super-Flo Service-Easy 82; C2 Super-Flo Smart Monitor 81; C3 Super-Flo Plug-and-Play Retrofit Skid 81; C1 Super-Flo Basic VSP Booster 79; C6 Super-Flo Energy-Saver 78.
- Table 2 footnote: "Scores of 65 are acceptable; over 80 is very good." This cut-off is for the eight-criterion concept screen, not for the AI-PRISM score.
- The team combines C7 and C2 into "SmartFlo Monitor".

### Sub-agents and evidence quality
- Table 3 lists 13 tools. Tool 13, AI-PRISM, "Rates the project on 7 factors and 20 sub-factors" and adds strengths, weaknesses, risks, recommendations, next steps "& a contra/bear case".
- A "proprietary Online Information Source Quality tool" weights regulatory bodies, annual reports and Gartner/McKinsey research "far more heavily than popular media or blogs." The weights are not shown.
- Table 4: the North American domestic booster pump market is "roughly USD 1.0–2.0 billion over the 2025–2033 period, growing about 7–9% per year". The figure covers all domestic uses, not only mid- to high-rise buildings.
- Table 6, simulated concept test (N= 20 simulated responses from three AI personae; "not on an actual survey or interview"), % low / % high / mean (1–5): Liking 15% (3/20) / 60% (12/20) / 3.75; Preference 20% (4/20) / 50% (10/20) / 3.65; Intent-to-Purchase 25% (5/20) / 45% (9/20) / 3.45.

### AI-PRISM result (Table 7)

Rows as printed (reasons omitted except where quoted):

| Factors | Scores (0-10) | Std Dev. |
|-|-|-|
| Product Advantage | 7.20 | 1.10 |
| Market Attractiveness | 6.80 | 1.20 |
| Marketing Leverage | 5.80 | 1.30 |
| Technological Leverage | 8.00 | 0.90 |
| Customer Need Level | 7.50 | 1.00 |
| Technical Feasibility | 7.80 | 0.90 |
| Environmental & Regulatory | 7.00 | 0.80 |
| Total Prediction Score TPS /100 | 71.26 | 1.50 |
| Probability of Success, Ps % | 80.3% | 3.0% |

- TPS row: "The TPS is the weighted sum of the seven factor scores using the model's prescribed weights, & places the project clearly above the normal cut-off region." The weights and the cut-off value are not shown. The body text rounds the TPS to "71.3/100".
- Ps row: "Using the algorithm, a TPS of 71.26 yields a Ps of approximately 80.3%, a much higher-than-average success rate at this point (just before major Development work begins)". The algorithm is not shown, and neither is the number of runs behind the SDs.
- Recommendation: Go, "but with disciplined execution": "The recommendation is to proceed, while still managing the identified commercial and channel risks carefully through further VoC, pilot work, and targeted market-entry planning."
- The team does the financial analysis. The sales forecast (tool 12) and Ps (tool 13) feed ECV, which Cooper prefers to NPV for "highly uncertain, risky projects" [19].

### Human role and timing
- Teams "shift from executing tasks to managing their AI agents." "Critically, accountability does not shift to AI—ownership must always rest with a responsible person."
- Table 8 (time reduction; time to widespread adoption): Stage 1 Build Business Case 50–70%, 0–3 years (2026–2029); Stage 2 Development & Testing 30–60%, 1–6 years (2027–2032); Stage 3 Launch 10–30%, 2–7 years (2028–2033). Footnote: "Estimates are based on literature and industry trends."
- AI agents as primary decision-makers at the three gates: "likely 7–15 years before this becomes standard practice."
- Stage 1 "was completed by AI-INSIGHT and us in one hour!" The report runs 35 pages.
- Text errors: the body points to "Table 2b", "Figure 3" and "Table 3 below" for content in Tables 2, 3 and 4. The product is named Super-Flo, SmartFlo and SmartFlo Monitor.

## Relevance to PrismOS

- **P-09 2026 Ps gap note**: Table 7 pairs TPS 71.26 with Ps 80.3%. PrismOS's `DEFAULT_PS_MODEL` gives 64.89% at 71.26 (computed from the repo lookup table, not from this source). The algorithm and weights are not shown.
- **P-04 AI-PRISM output parity**: each factor carries a score, an SD and a reason; tool 13 adds strengths, weaknesses, risks, next steps and a bear case.
- **P-07 65-point line**: the only 65 here is the concept-screen footnote to Table 2. For AI-PRISM, Table 7 says only "the normal cut-off region", with no value. Do not cite this article for a PRISM 65 cut-off.
- **C11 source-quality tiers (report 30; not on the roadmap)**: the source-quality tool ranks regulators, annual reports and analyst research above media and blogs. Its weights are not shown.
