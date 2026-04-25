# Cooper Outreach — Draft Email

> **Status**: Draft — send after Phase 1 demo is live at [DEMO_URL]
> **Strategy**: Math-validation request, not a partnership ask (per OSS review)
> **Framing**: Built → sharing → one specific math question → open door

---

## Version 1 — Short (~150 words)
*For LinkedIn InMail or a concise email*

**Subject:** Open-source PRISM implementation — question about the Ps algorithm

Dr. Cooper,

I built an open-source tool called PrismOS that implements your PRISM scoring model, ECV formulas, and Stage-Gate portfolio frameworks. It's MIT-licensed, free, and live at [DEMO_URL]. The demo is pre-loaded with the Robo-Crop case from your RTM paper so the math is visible immediately. Every Cooper-derived formula in the codebase has a JSDoc citation traceable back to its source paper, surfaced in the UI as a 📖 affordance next to each metric — and where I extended your work (e.g., the Ps lookup-table approximation, an ESG scope extension on EF), the disclosure is in-line, not buried.

One thing I couldn't resolve: your papers note that Perplexity created the score-to-probability conversion algorithm, but the algorithm itself isn't disclosed. I extracted 11 score/probability pairs directly from your published examples and built a piecewise linear lookup, with two extrapolated edge anchors (5% floor and 95% ceiling) outside the observed range. The tool labels every Ps output as "Estimated — exact algorithm not published."

Is the conversion function something you're willing to share, or can you tell me if my approximation is in the right ballpark?

John Swanson
R&D Director, NeoGraf Solutions

---

## Version 2 — Long (~300 words)
*For a more detailed direct email*

**Subject:** Open-source implementation of PRISM — math question on the Ps conversion

Dr. Cooper,

I built a free, open-source tool called PrismOS that implements your PRISM scoring model, ECV financial formulas, and Stage-Gate portfolio management frameworks. It's MIT-licensed and available at [DEMO_URL]. I'm writing because I want to make sure the math is right before I share it more broadly.

The tool covers the full 7-criterion, 20-sub-factor PRISM scorecard using the weights from your RTM paper (Research-Technology Management, July–August 2025), the gate-specific ECV formulas, and the portfolio bubble chart. The demo data is your Robo-Crop case, so anyone who's read the paper can immediately verify whether the numbers match. I treat citation rigor as the project's primary moat: every Cooper-derived formula in the codebase carries a JSDoc reference to its source paper (visible in the UI as a 📖 affordance next to each metric), and the public knowledge graph at [REPO_URL]/blob/main/docs/research/knowledge-graph.md shows the report ↔ wiki ↔ source ↔ code citation network with the gaps marked openly.

The one piece I couldn't nail down is the score-to-probability conversion. Your papers are clear that Perplexity Pro developed the algorithm, but the formula itself doesn't appear in any published source I could find. What I did: I extracted 11 score/probability pairs directly observable from your published examples (Robo-Crop evaluators, Project XXX runs, and the kHUB Table 1 sample) and built a piecewise linear lookup table through those points, plus a 5% floor and 95% ceiling for scores outside the observed range. The tool displays every probability with the label "Estimated Ps — approximation from published validation data. The exact algorithm was not disclosed."

That feels like the intellectually honest approach, but it would be better to have the real formula. My specific question: is the conversion function something you'd be willing to share? If not, can you at least tell me whether a linear fit through the observed data is a reasonable approximation, or whether there's a structural feature of the algorithm (logistic, piecewise, etc.) I'm missing?

PrismOS is aimed at mid-market R&D teams who need Cooper-framework portfolio management but can't justify $50K/year enterprise software. It's not a competitor to Stage-Gate International's offerings — it's closer to an educational implementation that might bring more practitioners to your frameworks.

Happy to share the source or walk through the math in whatever format works for you.

John Swanson
R&D Director, NeoGraf Solutions
[LinkedIn] | [DEMO_URL] | GitHub: [REPO_URL]

---

## Notes for John

- **When to send**: After Phase 1 is live and the demo URL is stable. A working link changes the dynamic.
- **Where to find Cooper**: LinkedIn (active), McMaster University faculty page, Stage-Gate International contact form. LinkedIn InMail is probably the fastest path to a reply.
- **If he doesn't respond in 3 weeks**: One follow-up is fine. After that, drop it and post on PDMA kHUB — Cooper may see it there organically.
- **What success looks like**: Any reply at all. Even "the algorithm is proprietary" is useful — you can update the disclaimer to say "algorithm is proprietary per Dr. Cooper's confirmation."
- **What to avoid**: Don't mention monetization, partnership, or co-branding in the first message. That's a second conversation if he's receptive.
- **The Criterion 3 discrepancy** (RTM sub-weights sum to 12) is another question worth asking if he replies, but don't lead with two questions — the Ps formula is the more important one.
