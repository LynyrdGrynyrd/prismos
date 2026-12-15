# Cooper (2023) — Exact readings from page images, for the PrismOS build

Source: Cooper, R.G. (2023). "Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists." *IEEE Engineering Management Review* 51(2), 75–87. Copy read: `portfolio-management/Expected_Commercial_Value_for_NPD_Projects_-_Engineering_Managment_Review_2023_-_Cooper.pdf.pdf`.

Method: pages rendered at 300 dpi and read from the images (not pdftotext). Every item below is marked **verified** (legible at 300 dpi) or **uncertain**. Journal page and PDF page given for each. Registry files were not changed; anything that bears on them is in the final section.

---

## 1. Table 2 — Probability of Technical Success (journal p. 83, PDF p. 10)

### Title — verified
"Table 2. Probability of Technical Success Predicted by Four Key Factors - Assessed at the Beginning of Development."

### Column headings — verified
Corner cell: "Factors" (lower left) / "Score (1-10)" (upper right). Score columns: **1**, **4**, **7**, **10**.

There is no instruction box above the table. The instruction is a merged cell inside the bottom row (see below).

### Factor rows and anchor descriptors — all verified

**Technical "Gap"** (quotes around "Gap" as printed; no definition line under the name in the table)
- 1: "Large gap between current practice & objective; must invent new science"
- 4: ""Order of magnitude" technology change needed"
- 7: "Step change only; short of "order of magnitude""
- 10: "Incremental improvement; more an engineering repackage"

**Project Complexity**
- 1: "Difficult to define a solution; many technical hurdles"
- 4: "Can envision a solution, but many technical hurdles"
- 7: "A technical challenge but "do-able"; can envision a solution & solutions to hurdles"
- 8-anchor column (10): "Straightforward technically" (printed hyphenated across lines: "Straight- forward technically")

**Technology Skill Base**
- 1: "Technology new to the business/company; (almost) no technology skills in-house"
- 4: "Some technology experience & skills, but probably Insufficient" (capital I on "Insufficient" as printed)
- 7: "Technology is selectively practiced in the business or company"
- 10: "Technology is widely practiced in business or company; we have the skills, knowledge & experience"

**Availability of People & Facilities**
- 1: "No appropriate RD&E people or facilities in the business; must hire and/or build"
- 4: "Acknowledged shortage in key RD&E areas"
- 7: "RD&E resources are available, but are in strong demand; a challenge to access them – must plan & resource in advance"
- 10: "The right RD&E people & facilities are immediately available" (printed across lines: "The right RD&E people & facilities are immediately available")

### Bottom row — verified
Row label: "Total Score out of 10 Converted to Probability of Technical Success"
Instruction cell (merged, spanning the score columns): "Score the project on each factor (1-10), take the Mean Score across the 5 factors (1-10); then determine the probability of success from percentages below.*"
Conversion row: **14.5%** (mean 1), **41.5%** (4), **68.5%** (7), **95.5%** (10).

### Footnote — verified, word for word
"* Equation is: Tech Success Probability = 9.0 x Mean Score + 5.5"

Note: the instruction cell says "across the **5** factors" but the table lists **four** factors. As printed — not a reading error.

### Which end is favourable — verified
10 is the favourable end on every factor: at 10 the gap is an "Incremental improvement", complexity is "Straightforward technically", the skill base is in-house, and people/facilities are "immediately available". Corroborating text (journal p. 84, PDF p. 11): projects scoring "10 out of 10 across all four factors in Table 2 have an exceptionally high likelihood of technical success—over 95%, almost a sure thing"; low scorers sit at "15% or lower".

### Factor definitions (in §5.4 text, not in the table) — verified, journal pp. 83–84, PDF pp. 10–11
1. "The size of the technical gap" — the gulf between current industry practice and what the NP needs; whether invention/new science is required.
2. "Project complexity" — how difficult it is to define/envision a technical solution, and the number of hurdles.
3. "Technology skill base" — how new the technology is to the business, and whether the RD&E skill base exists in the business.
4. "Availability of people and facilities" — whether they exist and are readily available, or must be hired/built.

---

## 2. Table 1 — Probability of Commercial Success (journal p. 83, PDF p. 10)

### Title — verified
"Table 1. Probability of Commercial Success Predicted by Two Factors - Assessed at the Beginning of Development."

### Headings — verified
Column axis (top-left diagonal cell): "Product Advantage". Row axis (same cell): "Resource Leverage & Newness to Firm".

**Columns:**
- ""Me Too" Product: Scores 0 out of 10"
  - "Essentially the same as the competition; no "wow" factor for customer"
  - "No compelling value proposition"
  - "No unique customer benefits"
- "Somewhat Superior Product: Scores 5 out of 10"
  - "Somewhat different than competition"
  - "Modest value proposition, but no real customer "wow" factor"
  - "Has benefits for customer, not really unique nor strong"
- "Customer Energizer Product: Scores 10 out of 10"
  - "Clearly differentiated from competitive products"
  - "A strong compelling value proposition; creates a clear "wow" from customer"
  - "Offers unique benefits to the customer"

**Rows:**
- "High Leverage, Familiar Area: Scores 10 out of 10"
  - "Not a new market for us"
  - "Have served these customer needs & made these types of products before... very familiar"
  - "Leverages our salesforce & distribution system"
  - "We have good market knowledge here"
- "Moderate Leverage, Somewhat Familiar: 5 out of 10"
  - "Somewhat of a new market for us"
  - "Have not served these exact customer needs & nor made exactly these types of products before, but similar ones"
  - "Somewhat leverages our salesforce & distribution system"
  - "We have some market salesforce knowledge here" (printed "market salesforce" — as shown)
- "Low Leverage, New & Unfamiliar Area: 0 out of 10"
  - "A totally new market for us"
  - "Have not served these customer needs nor made these types of products before... quite new to us"
  - "Does not leverage our salesforce & distributions system" (printed "distributions" — as shown)
  - "We have little/no market knowledge here"

### The nine cell values — verified, re-confirmed at 300 dpi
|  | Me Too (0) | Somewhat Superior (5) | Customer Energizer (10) |
|---|---|---|---|
| High Leverage (10) | 27.0% | 61.6% | 88.5% |
| Moderate Leverage (5) | 10.7% | 36.9% | 71.7% |
| Low Leverage (0) | 3.1% | 16.8% | 47.8% |

### Note under the table — verified, word for word
"Note: The average probability of success is 54.8%"
(Boxed, overlapping the lower-right of the table. The 54.8% is not the mean of the nine cells — that is 40.5% — it is probably a model output (NewProd's constant converted at t(186), 0.33/2.73 = 54.80%; an inference, see RESIDUE B2), not an observed base rate; the paper does not say.)

### What the two factors mean (§5.3, journal pp. 82–83, PDF pp. 9–10) — verified
§5.3 names the two dominant factors as: 1) **Product Advantage** — one extreme is the ""me too" product with no competitive advantage" (low success rate), the other the ""customer energizer"" (clearly differentiated, "wow" response, compelling value proposition, unique benefits); it "alone accounts for as much as 26% of NP profitability in some success/failure studies". 2) **"Leverages the Business' Core Competencies and is a Familiar Market and Product Area"** — a low probability when the firm has few/no marketing/sales skills or resources to leverage and the market is new and unfamiliar; high odds when the area is familiar and the skills can be leveraged.

So yes: in Table 1 a **high score on the row factor means high leverage AND low newness combined** — it is a single combined factor, not two separate scores. Projects "high on both factors have a very high chance of commercial success—almost 90%"; "very low on both… the odds of commercial success are close to zero" (journal p. 82, PDF p. 9).

Pc here is explicitly conditional (journal p. 82, PDF p. 9): "The probability of commercial success, given that the product has been successfully developed, is given in Table 1."

---

## 3. When to use which — tables vs. Modified Delphi (§§5–5.4, 6)

### Does Cooper say to use both, compare, or average them? — verified (absence)
**No.** Nothing in §§5–6 instructs using the tables and Delphi together, comparing them, or averaging them. They are presented as alternative routes to the same estimates:
- Article summary (journal p. 76, PDF p. 3): estimating realistic probabilities "is handled in two ways: a group prediction process based on the modified Delphi method, and recently developed probability tables based on empirical research."
- §5.2 (journal p. 82, PDF p. 9): "a few simple tables have been recently created that project teams can use to estimate the probability of technical and commercial success quite well. These probabilities can then be used in the ECV model."
- §6 (journal p. 84, PDF p. 11): "(one can use the two tables for a quick estimate)" — the tables are framed as the quick route.

### Modified Delphi steps (§5.1, journal pp. 81–82, PDF pp. 8–9) — short verbatim quotes
- Purpose: the approach "integrates the collective wisdom of a well-informed group to yield an answer to a difficult question" (p. 81).
- Panel: "Gather a small group of technical experts together: the technical people on the project, and others who also know this technology" (p. 82).
- Discussion first: the facilitator "asks them to identify the technical risks, and one by one, possible solutions to these risks are discussed. After about an hour of discussion…" (p. 82).
- Private vote: "each group member is asked to privately write down their best estimate of the probability of technical success on a post-it note. These are posted on a white board" (p. 82).
- Convergence: "the average estimate is simply used as the success probability" when estimates are close; if they diverge, discuss the reasons and take "another "vote""; "in almost all cases, no more than three votes are needed to reach consensus" (p. 82).
- Scope: "This modified Delphi approach can also be used to estimate the probability of commercial success, given technical success" (p. 82).

### Splitting Pt into Pd and Pv — verified (near-absence)
Beyond the Robo-Picker line, the paper gives **definitions but no splitting procedure**:
- The only arithmetic is the Robo-Picker case (journal p. 80, PDF p. 7): "Probability of Development Success (Stage 3 only) = 62.5% (a calculated number: 0.50/0.80)", where 0.50 is Pt and 0.80 is Pv — i.e. Pd is backed out as Pt ÷ Pv, which presupposes Pv was estimated first (in the case, by the team via modified Delphi: the probabilities "were estimated by the project team using a modified Delphi approach", same page).
- Appendix C (journal p. 86, PDF p. 13) defines the pieces: Pv = "probability that Validation and Testing will be a success, given a successful Development stage"; Pd = "probability that Development (Stage 3) will be successful"; Pt = "probability of technical success overall (probability that both Development and Validation results are [successful])", with Ps = Pc × Pv × Pd = Pc × Pt.
- No table, equation, or Delphi variant anywhere in the paper says how to obtain Pv separately in the first place. That gap is real, not a missed page.

---

## 4. Appendix B/C — the Gate 2 equation (journal p. 86, PDF p. 13)

Re-read at 300 dpi. Evidence: the full-page 300-dpi render of journal p.86 (PDF p.13). Note: the earlier crop file `crop-gate2-equation-p86.png` starts below the equation line and does not show the S·Ps term; it is not evidence for this reading.

### Exact characters — verified
The Gate 2 equation (top of the right-hand column, Appendix C) reads, with the line break as printed:

```
ECV = S * Ps − C * Pt * Pf − V * Pd *
Pf − D * Pf − F
```

- The **S * Ps term carries no Pf** — no superscript, no subscript, no trailing factor, and the next line begins with "Pf" belonging to the **V * Pd * Pf** term (the V term is split across the line break: "V * Pd *" ends line 1, "Pf" opens line 2). There is no other character between "Ps" and the minus sign.
- Every cost term does carry Pf: C * Pt * Pf, V * Pd * Pf, D * Pf; the final F stands alone.
- Definitions printed immediately below: "where Pf = probability that Feasibility results will be positive" and "F = cost of Stage 2, Feasibility."
- Heading above it (middle column): "Gate 2: Decision to undertake a Feasibility Assessment and spend $F:"

So the registry's suspicion is confirmed as a **reading**: as printed, the payoff term lacks the Pf that logic (Pf × ECV-at-Gate-3) would predict. Whether it is a typesetting omission cannot be settled from this paper.

For reference, the Gate 3 equation on the same page (middle column) — verified: "ECV = S * Ps − C * Pt − V * Pd − D", and Gate 4 (left column): "ECV = S * Pc * Pv − C * Pv − V".

---

## Corrections to the registry

No registry value is contradicted. Three additions/confirmations:

1. **Gate 2 Pf (registry residue item): upgraded from "suspected" to "confirmed as printed."** At 300 dpi there is definitively no Pf on the S * Ps term; the line-break Pf belongs to the V term. The registry's "recorded as printed, not fixed" is the correct treatment.
2. **New paper-internal slip (not in the registry):** Appendix B (journal p. 85, PDF p. 12) says the EV coming out of Development is "the probability that Development results are positive (62.5%) times the Gate 2 EV ($2.74M)" — $2.74M is the **Gate 4** EV everywhere else in the paper (and in the registry's worked progression); "Gate 2" there is a mislabel in the paper's prose. The arithmetic (0.625 × 2.74M − 0.6M = $1.113M) is unaffected.
3. **Faithful-copy details for UI text:** Table 1 as printed reads "market salesforce knowledge" (Moderate row) and "distributions system" (Low row), and Table 2 reads "probably Insufficient" with a capital I and "across the 5 factors" for a four-factor table. If the app reproduces the descriptors, decide deliberately whether to reproduce these typos or silently correct them — they are in the original.
