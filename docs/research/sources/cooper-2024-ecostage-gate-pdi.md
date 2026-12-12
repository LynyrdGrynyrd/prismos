# Eco-Stage-Gate: Building Sustainability Into Product Innovation (PDI version, Oct 2024)

- **Author**: Robert G. Cooper
- **Date**: October 2024
- **Source**: Product Development Institute, "Business Publications: A Spotlight Article" (12 pages). The same paper, revised, is IEEE Engineering Management Review 53(5): 25-32, 2025, doi 10.1109/EMR.2024.3493492 (summary: [cooper-2025-ecostage-gate.md](cooper-2025-ecostage-gate.md)).
- **PDF**: `pdfs/Cooper-2024-Eco-Stage-Gate-PDI.pdf` (gitignored; supplied by the owner on 2026-12-12)

## What it contains

- **Figures 1a and 1b** list the eco-design work in each stage. Pages 3-6 repeat them as text.
- **Table 1** lists eco-design methods and tools (from Jugend et al. 2020): analytical methods, evaluation and classification, organizational, design orientation, guidelines, environmental indicators, list of restricted materials, manuals and standards, matrices, software.
- **Table 2** is the Strategy-Reward-Win gate scorecard (the VBS of Cooper and Sommer 2023), with anchors at 0, 5 and 10 and weights. It is not a list of eco-design questions. Question 1b, "Important to Business' Mission", gives "ESG, reduces carbon footprint" as an example. The project score is 10 times the cube root of the three factors multiplied together; "a Project Score of about 65 out of 100 is usually good enough to proceed".

## The stage items (pp. 3-6)

- **Idea generation.** Strategic analysis of "sustainability trends, needs, and regulations" in the strategic arenas; technological assessment; eco-innovation focus. Screening ideas (Gate 1): "Evaluate ideas based on potential ecological benefits and market demand for green products; also cost impact and customer value assessment."
- **Stage 1, Concept & Scoping.** Environmental assessment "early, during the Concept phase": a "high-level screening of potential environmental impacts"; identify eco-friendly materials or processes; "Perform a Life Cycle Assessment (LCA) to understand the product's potential environmental footprint from raw material extraction to end-of-life disposal"; set sustainability goals and targets. Eco-risk identification: environmental risks and opportunities in design, materials and manufacturing.
- **Stage 2, Build Business Case & Feasibility.** Green criteria in the feasibility studies (eco-friendly materials, energy-efficient manufacturing, supply chain sustainability); "a detailed baseline of the product's environmental impact across its lifecycle"; competitors' sustainable design efforts; sustainability metrics in the feasibility analysis; compliance with current and anticipated regulations (RoHS, REACH, circular economy policies); potential for eco-certification or green marketing; an eco-cost-benefit analysis.
- **Stage 3, Development.** Environmental criteria embedded in the product specifications (Design for the Environment); eco-design tools and methods; collaboration with suppliers, sustainability experts and academics; lower-impact materials; energy- and resource-efficient manufacturing; design for disassembly and recyclability; "Implement the Life Cycle Assessment (LCA) to objectively evaluate environmental impacts."
- **Stage 4, Testing & Validation.** Prototypes tested for performance and environmental impact, in real-world conditions (energy efficiency, durability, emissions); real-world feedback on sustainability features; "thorough environmental impact assessments"; third-party certification (Energy Star, Cradle to Cradle, Ecolabel).
- **Stage 5, Launch.** Green marketing; sustainable packaging; sustainable distribution; plans for recycling, disposal or take-back.
- **Post-Launch Review.** The actual environmental impact against expectations; tracking it after launch; lessons fed back into eco-design.

## Relevance to PrismOS

- G-13's eco-design checklist (`modules/gates/model/eco-design.ts`) words these items as Yes, No or Not applicable questions. Each gate checks the stage just finished (a PrismOS convention): Gate 1 idea screening, Gate 2 Concept & Scoping, Gate 3 Business Case, Gate 4 Development, Gate 5 Testing & Validation; the post-launch review covers Launch and Post-Launch.
- The first LCA belongs to Concept & Scoping, which matches `LcaStatusSchema`'s "preliminary at the concept stage". Cooper's January 2025 PDMA kHUB article places the preliminary LCA at Build Business Case instead.
- The specs described the IEEE version's Table 2 as "questions per stage", with an LCA "redone with test data" at Testing and "ahead of legislation" at post-launch. Neither phrase is in this version; the IEEE text may differ and was not checked.
- Table 2 matches the VBS weights already in the [VBS wiki page](../wiki/vbs-scorecard.md) and feeds S-09.
