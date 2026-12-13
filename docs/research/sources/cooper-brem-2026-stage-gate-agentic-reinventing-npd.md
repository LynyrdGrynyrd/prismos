# Stage-Gate Agentic: Reinventing New Product Development with Artificial Intelligence

- **Authors**: Robert G. Cooper, Alexander M. Brem
- **Date**: June 2026
- **Source**: Product Development Institute, Business Publications ("A Spotlight Article"). Cooper's July 2026 kHUB article lists a version with this title as in process at IEEE Transactions on Engineering Management.
- **URL**: http://www.bobcooper.ca/images/files/articles/6/AgenticStageGateinPDICooperBremJune_52026.pdf

## Summary

Cooper and Brem set out the three-stage agentic model, add "dynamic gating" between gates, and discuss trust in AI agents. Appendix A reworks the CFH pump case from the May 2026 article with 15 tools, human challenges to the agent, a five-year sales forecast and a new AI-PRISM result. The authors say the appendix "should be read as an illustrative proof-of-concept rather than as a formal empirical validation".

## Key Findings

### Compression and dynamic gates
- "As execution costs approach zero, the overhead of decision-making can exceed the cost of the work being decided upon." The response: remove some decision points or automate the gate decision.
- An integrating agent gives ongoing "gate-like" assessments of metrics such as the "project's economic value" and the "likelihood of success".
- Figure 2: metrics feed a manager dashboard and the Go/No-Go recommendation updates in real time. "The 'Plan' is the target for that metric's value, and is agreed by the project team and managers at the previous gate."
- If metrics such as "economic value" or the "Go/Kill recommendation" turn negative, an "On-Demand" gate meeting is held. Otherwise the three defined gates run as usual. Senior managers "retain final authority for major investment decisions."

### AI-INSIGHT tools and process (Table 1)
- 15 tools. Two are new compared with the May list: tool 6, Source of Supply Assessment (manufacturability, component and material availability, sourcing options, risks), and tool 13, Risk Registry, a risk log "with likelihood, impact, & required mitigating actions for each identified risk." Tool 15, AI-PRISM, scores "7 factors & 20 sub-factors" and gives a bear case.
- "After each task is completed, the agent pauses and awaits the team's review and challenges before proceeding to the next task."
- Table 1's "Abbreviated Description" of the four tasks P-06 turns into prompts, verbatim (p. 4):
  - 3, Market Assessment: "Analyzes market size, growth, segments, drivers, barriers, & long-term potential for the target category."
  - 5, Technical Assessment: "Outlines the likely technical solution, feasibility, key risks, & mitigation options versus industry practice & in-house capabilities."
  - 6, Source of Supply Assessment: "Evaluates manufacturability, component & material availability, sourcing options, and related risks & mitigations."
  - 7, Voice of the Customer: "Builds user personae and derives their problems, needs, preferences, & “ideal product” expectations, plus an integrated VoC summary."
- The team picks the tasks: "AI-INSIGHT then asks us which of the 14 assessments or tasks in Table 1 above we wish to undertake". Table 1 numbers the tools; it sets no required order.
- Stage 1 took "about two hours", including the team's dialogue. The report is "almost 100 pages". Some results, "such as the VoC, must be verified by humans".
- AI-INSIGHT runs on Perplexity Pro, which gives access to "OpenAI GPT-5, Anthropic Claude, Sonnet 4, Google Gemini Pro-class models, Sonar, Kimi K2.6, and DALLE". Which model produced the AI-PRISM scores is not shown.

### Example results
- The agent first gave a market of about $1 billion, which covered all residences. After a challenge it proposed: "I will treat 4+ storey multifamily and similar occupancies as your core served available market, and apply a 10–25% band as a first-pass filter".
- Table 4: market "in the low1 billion USD range" (as printed), growing "roughly 6–7% annually over the next decade". The May article said USD 1.0–2.0 billion and 7–9% per year.
- Table 6 (20 simulated customers from three personae; % low / % high / mean): Liking 17% / 72% / 3.60; Preference 13% / 74% / 3.90; Intent-to-Purchase 23% / 60% / 3.80.
- Table 7, Year 5: likely market 300 (USD M); share 3.0%; ~600 units; revenue 2.70 pessimistic, 9.00 likely, 18.75 optimistic (USD M). Share figures are "judgmental ramps".

### AI-PRISM result (Table 8)

| Factor | Score (0-10) | Std Dev |
|-|-|-|
| Product Advantage | 7.45 | 0.45 |
| Market Attractiveness | 7.06 | 0.41 |
| Marketing Leverage | 5.90 | 0.66 |
| Technological Leverage | 7.60 | 0.39 |
| Customer Need Level | 8.17 | 0.38 |
| Technical Feasibility | 8.03 | 0.40 |
| Environmental Regulatory Factors | 8.05 | 0.42 |
| Total Predicted Score (TPS) | 74.88 | 2.04 |
| Probability of Success (Ps) | 86.7% | 6.6% |

- Ps row: "Using the prescribed AI-PRISM algorithms, the resulting success probability is high, but should be interpreted as contingent on focused commercial execution rather than automatic success." Not shown: the algorithms, the weights behind "The weighted portfolio of factor scores", and the number of runs. The body rounds the TPS to "75/100".
- Against the May article (its Table 7): TPS 71.26 becomes 74.88 and Ps 80.3% becomes 86.7%. Factor SDs fall from 0.80–1.30 to 0.38–0.66, but the Ps SD rises from 3.0% to 6.6%.
- Main weakness: "The business is not naturally positioned in the exact residential booster decision chain".
- Recommendation: "Go, with focus." "The condition attached to this 'Go' is that CFH must treat channel access, proof of value, and ease of use as critical workstreams rather than secondary issues". No owner or due date is given. Ps and the sales forecast feed ECV; the team does the financial analysis [34].

### Trust, oversight and timing
- "managerial trust" strongly correlates with intention to adopt and actual adoption of AI in NPD [24]. "Until AI achieves near-perfect accuracy—which is unlikely in the foreseeable future—organizations must maintain rigorous human oversight as a final safeguard."
- Without domain experts on the team, AI output risks "substituting algorithmic confidence for informed human judgment."
- Table 2 (time reduction; widespread adoption): Build Business Case 50–70%, 1–4 years (2026–2029); Development & Testing 30–60%, 2–7 years (2027–2032); Launch 10–30%, 3–8 years (2028–2033). The bracketed years match the May article; the year spans do not (May: 0–3, 1–6, 2–7). AI agents as primary gate decision-makers: "likely 7–15 years".
- Text errors: "Seven concrete product concepts" are generated, then the agent "screens all ten candidates". The chosen pair is C2 and C5 (May: C7 and C2, numbered differently).

## Relevance to PrismOS

- **P-09 2026 Ps gap note**: Table 8 pairs TPS 74.88 with Ps 86.7%. `DEFAULT_PS_MODEL` gives 69.14% at 74.88 (computed from the repo, not from this source). The algorithms and weights are not shown.
- **P-04 and P-06**: per-factor SDs, a bear case and a Risk Registry tool support AI-PRISM output parity. The pause for team review after each task matches the P-06 prompt pack's review between steps.
- **G-10 Conditional Go**: "Go, with focus" carries one stated condition but no owner or due date; G-10 adds those.
- **G-11 and G-12**: the Figure 2 "Plan", agreed at the previous gate, and the On-Demand gate match G-11's plan-vs-actual drift. Table 1 tool 6, Source of Supply Assessment, supports G-12.
