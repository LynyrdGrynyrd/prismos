# Lane D — Consultant White Papers & Industry Benchmark Reports
### The practice layer: NPD / innovation benchmarks for PrismOS defaults, target bands and KPIs

**Scope & method.** Practice-layer sources only (industry associations, benchmarking houses, major consultancies, and — flagged — vendor studies). Numbers were taken from the publisher's own page/report where reachable; where a figure is only available second-hand (a press summary or a third party quoting a paywalled/gated report), that is stated in the entry and the grade is lowered. Grades: **A** = association/benchmarking-house study with stated sample, primary source read; **B** = reputable consultancy survey, primary or near-primary; **C** = consultancy framework/secondary summary, or gated report read via summary; **D** = vendor marketing / commissioned study — directional only, never use as a default without corroboration.

**Headline for the builder — PrismOS's shipped bands vs. the industry evidence:**

| PrismOS default (from the UX review) | What the benchmarks say | Verdict |
|---|---|---|
| Kill Rate target band **30–50%** | PDI/APQC (2011): average business kills **20.3%** of development projects pre-launch; top quartile kills only **5.0%**; bottom quartile kills **30.0%**. Best-vs-worst cut: worst performers kill **40.0%**, best **24.3%** (different cut of the same study — see §2). | **Challenged, definition-dependent.** 30–50% is *above* the observed average and at/above the worst-quartile level **if the denominator is projects entering Development**. It is defensible only if the denominator includes idea-stage attrition (Cooper's funnel: ~60 ideas per commercial success). Label the denominator in the UI or lower the band. |
| Hit Rate bands (app: **>50% strong / 30–50% / <30%**) | Launched-product success: PDMA CPAS 61%; PDI/APQC development-project success 53.2% (top quartile 70.0%); best-vs-rest PDMA: best firms 82.5%. | **App bands corrected 2026-12-15:** an earlier version of this report claimed the app ships an 80% hit-rate floor; it does not — the app's hit-rate bands are >50% strong / 30–50% / <30%. Against the benchmarks, a "strong" marker above 50% is lenient: average launched-product success is ~61% (PDI/APQC's 53.2% counts projects entering Development), and best firms reach 82.5% of launches (the PDI/APQC top quartile, 70.0%, again per project entering Development). *(Denominators corrected 2026-12-15, report 32.)* |
| On-Time floor **40%** | PDI/APQC: average business delivers **44.4%** of NP projects on time. APQC Open Standards: **median 75%** of new development projects launched on time (bottom performers 60%). | **Supported as a floor, but lenient.** 40% sits just under the PDI/APQC average; it is far below APQC's median on the (different) "launched on time" measure. Keep 40% only if PrismOS measures *projects delivered on time*; if it measures *launches on time*, the floor should be ~60–75%. |
| Bucket targets **45 / 35 / 15 / 5** (Incremental / Adjacent / Transformational / Radical) | Nagji & Tuff (HBR 2012) and Bain's Engine 1/2 framing: outperformers allocate ~**70% core / 20% adjacent / 10% transformational** of innovation *resources*; returns invert (~10/20/70). Cooper/APQC best performers tilt more to breakthroughs than average firms but stay majority-incremental. | **Directionally aggressive.** Bucket targets are shares of resources remaining; the 45/35/15/5 values are demo seed data, not app defaults (corrected 2026-12-15 — an earlier version of this report described the targets as "in points"; they are resource shares, the same unit as the benchmarks). PrismOS's 45% incremental is far below the ~70% core norm and its 35% adjacent + 20% transformational/radical is roughly double the benchmark transformational share. |
| Time-to-market (app tile carries **no target**) | Cooper/APQC best-practices study: average idea-to-launch **18.4 months** (~552 days); 28.4% of businesses take >2 years, 23.6% ≤1 year. PDI/APQC: 55.1% of businesses average <18 months idea-to-launch. | **No app target exists to challenge** (corrected 2026-12-15 — an earlier version of this report claimed a 365-day TTM target/median; the app's TTM tile carries no target). If a target is ever set: 365 days is roughly the top-quartile boundary, not a median expectation — the observed average is 18.4 months. |
| Demo portfolio Average Ps **57%** | Cooper's Table 1 stated average Pc = 54.8%; PDI/APQC success rate 53.2%; PDMA launched-product success 61%. | **Supported.** A portfolio-average Ps in the mid-50s is squarely in the observed industry range. |

---

## 1. PDMA Comparative Performance Assessment Study (CPAS) 2012
- **Publisher / citation:** Product Development & Management Association; Markham, S.K. & Lee, H., "Product Development and Management Association's 2012 Comparative Performance Assessment Study," *Journal of Product Innovation Management* 30(3), 2013 (study fielded 2012).
- **Sample:** 453 companies / business units in 24 countries; 562-question survey.
- **Benchmarks (verbatim context):**
  - "61 percent of launched products succeeded in the market" (2012 CPAS).
  - Best firms' new-product success rate **82.5%**, vs. **53.8%** for the rest.
  - Ideas per commercial success: best firms **4.5 ideas**, the rest **11.4 ideas**.
  - Use of a formal NPD process **fell from 69% of firms (2004 CPAS) to 49.1% (2012)**, even though top performers relied on formal processes *more*.
  - Failure rates by industry (2012 CPAS sector range): **35–45%**. *(Corrected 2026-12-15: the 35–49% range belongs to the 2004 BP3 study, not the 2012 CPAS.)*
  - Earlier CPAS waves: success rate stable at **58% (1990), 59% (1995), 59% (2004)**; sales from new products 28% and profits 28.3% in 2004.
- **Grade / bias:** **A−** — association survey, peer-reviewed write-up; the headline figures above were read via secondary summaries of the JPIM article (paywalled), hence the minus.
- **So what for PrismOS:** The single best anchor for a "Hit Rate" KPI: launched-product success clusters at ~55–61% for average firms, ~82% for the best. The app's hit-rate "strong" band (>50%) sits at the average-business level; best-in-class (~82.5%) is far above it. The 4.5 vs 11.4 ideas-per-success spread is a ready-made funnel-efficiency benchmark for the Ideas module.

## 2. PDI / APQC — *New Product Development: Process Benchmarks and Performance Metrics* (2011)
- **Publisher / citation:** Product Development Institute & American Productivity & Quality Center (Edgett, 2011). The Cooper/Edgett benchmarking book behind many Stage-Gate statistics.
- **Sample:** Benchmarking study of businesses' NPD programs (the McKinsey launch article cites the companion APQC/PDI dataset at N=211 companies).
- **Benchmarks (Exhibit 2.2/2.3, verbatim):**
  - Average business: **Success Rate 53.2% / Failure Rate 26.5% / Kill Rate 20.3%** (of projects entering development).
  - Top 25%: **Success 70.0% / Failure 10.0% / Kill 5.0%**. Bottom 25%: **Success 35.0% / Failure 35.0% / Kill 30.0%**.
  - A second cut (best vs. worst *performers*, Exhibit 2.12) gives different kill figures — best 24.3% killed, worst 40.0% killed — because the grouping variable differs. **Do not mix the two cuts.**
  - Only **44.4%** of new-product projects in the average business are delivered on time.
  - New products (prior 3 years) contribute on average **27% of revenue and 25% of profits** (also the APQC/PDI table reproduced by McKinsey, §6).
  - "In about half of the businesses studied, gate meetings do not produce decisions"; only **19.2%** of businesses rate their NP efforts as very productive relative to R&D spend.
- **Grade / bias:** **A−** — benchmarking-house primary data; read via the report text reproduced on Scribd and corroborating summaries, not from APQC's gated original.
- **So what for PrismOS:** This is the source that most directly **challenges the 30–50% Kill Rate band** and **supports the 40% On-Time floor** (as an average-business line). It also supplies a defensible "Portfolio Health" trio — success/fail/kill must sum to 100% — and a vitality benchmark (27% of revenue from ≤3-year-old products) PrismOS could show next to its "Pipeline Value % of revenue" KPI.

## 3. APQC Open Standards Benchmarking — Product Development measures (ongoing; page updated 2022)
- **Publisher / citation:** APQC, "Measure and Improve Product Development Performance," apqc.org (data from APQC Open Standards Benchmarking in product development).
- **Sample:** APQC OSB database (rolling, peer-group based; exact n varies by measure and is shown only to participants).
- **Benchmarks (verbatim):**
  - "at the median, only **75 percent** of new development projects are launched on time. Bottom-performing organizations see only **60 percent**."
  - On budget: "At the median, **74 percent** of these projects stay on budget, and for bottom-performing organization this number is only **61 percent**."
  - Median cost to perform the product-development process: **$30.87 per $1,000 in revenue**.
  - APQC's measure set (29 measures) includes design-to-launch time, time-to-profitability, on-time launch rate, and revenue from new products — i.e., the canonical KPI list.
- **Grade / bias:** **B+** — benchmarking authority, primary page read; underlying dataset is paywalled and rolling, so treat values as the last published snapshot.
- **So what for PrismOS:** Directly relevant to the On-Time KPI definition problem: if PrismOS's "On-Time" means *launched on time*, APQC says the median is 75% and PrismOS's 40% floor is meaningless; if it means *projects delivered on time*, use §2's 44.4%. Pick one definition and cite the matching benchmark in the UI tooltip.

## 4. Cooper, Edgett & Kleinschmidt — APQC Best Practices in NPD study (2003–2004; RTM series)
- **Publisher / citation:** APQC benchmarking study reported in Cooper, Edgett & Kleinschmidt, "Benchmarking Best NPD Practices" (Research-Technology Management series, 2004–2005).
- **Sample:** Business units benchmarked on 113 prescribed practices; performance split into top/bottom 20%.
- **Benchmarks (verbatim context):**
  - "The success rate is a respectable **60 percent**, on average."
  - Average time to market (idea to launch): **18.4 months**; **28.4%** of businesses take longer than two years; **23.6%** take one year or less.
  - New products ≈ **28% of sales** on average; top 20% of businesses: **38% of sales and 42.4% of profits** from new products.
  - On-time/on-budget: average businesses miss launch dates on almost half their projects and **42.9%** are over budget; the top group achieves **79.4% on schedule and 79.0% on budget**, and drives slip rates down to **17.2%**.
- **Grade / bias:** **B+** — primary study by the Stage-Gate authors (note the interest: they sell the remedy); read via the RTM text reproduced at thefreelibrary.com.
- **So what for PrismOS:** Supplies the time-to-market distribution (average 18.4 months) for any TTM target PrismOS might set *(corrected 2026-12-15: the app has no 365-day target)*, and a second on-time anchor (top ≈ 79%). Also a "vitality" benchmark pair (28% average / 38% top) for any revenue-from-new-products KPI.

## 5. Stage-Gate International — published research summaries (2025)
- **Publisher / citation:** Stage-Gate International (SGI), research/benchmarking summaries published on stage-gate.com and in SGI-cited secondary guides, 2025.
- **Sample:** Cites "a major APQC benchmarking study" (the APQC NPD adoption study); underlying n not stated on SGI's public pages.
- **Benchmarks (verbatim):**
  - "A major APQC benchmarking study found that **88% of U.S. firms** involved in NPD apply Stage-Gate® to manage their projects from idea to launch."
  - "A more recent PDMA global study found about **54% of firms worldwide** use Stage-Gate or a similar structured process."
  - SGI-associated benchmarking, as summarized by third-party guides: disciplined idea-to-launch users reach success rates of **63–78%** (best-in-class 78%, average Stage-Gate users 63%) vs. **24%** for ad-hoc/weak performers.
- **Grade / bias:** **C−** — the trademark owner's own summaries; adoption and success figures are marketing assets for SGI. The 88% figure is second-hand (SGI quoting APQC) on every public page found. Directional only.
- **So what for PrismOS:** Useful for the Methodology pages' adoption context ("most firms use some gated process"), but **do not** use 63–78% as a Ps or hit-rate prior — it conflicts with the neutral PDMA/PDI figures (§§1–2) and is self-interested. If cited in-app, attribute it to SGI explicitly, as PrismOS already does for Cooper-derived material.

## 6. McKinsey — "How to make sure your next product or service launch drives growth" (2017)
- **Publisher / citation:** McKinsey & Company, Marketing & Sales Practice, October 2017 (Buffoni et al.).
- **Sample:** McKinsey cross-industry launch survey (2015; 50+ launches analysed in depth per the exhibit notes) plus the APQC/PDI 2011 dataset (N=211) reproduced in Exhibit 1.
- **Benchmarks (verbatim):**
  - "More than **50 percent** of all product launches fail to hit business targets"; "average failure rates are high across the board—**over 40 percent**—with consumer and retail performing worst and pharma performing best."
  - "More than **25 percent** of total revenue and profits across industries comes from the launch of new products."
  - APQC/PDI table as reproduced by McKinsey: average firm **27% of revenue / 25% of profit** from new products (prior 3 years); top quartile **36% / 31%** (as calculated from the exhibit by secondary readers); bottom quartile ~10% / 10%.
  - "Our research showed **no correlation** between the amount invested in a launch and the rate of success" (nor between launch frequency and success).
  - Launch capabilities most correlated with success: team collaboration **51%**, incorporating market insights **44%**, planning upcoming launches **38%**, growing talent **38%**.
- **Grade / bias:** **B** — primary McKinsey article/PDF read; consultancy survey, self-reported outcomes.
- **So what for PrismOS:** A second, independent anchor that launched-product success ≈ 50–60% at best on average — reinforcing §1's reading of the app's hit-rate bands. The capability correlations are candidate inputs for PRISM-adjacent "launch readiness" guidance, and the no-correlation finding supports PrismOS's ECV-over-spend logic (rank by expected value, not budget size).

## 7. McKinsey — *The State of AI in 2025: Agents, Innovation, and Transformation* (2025)
- **Publisher / citation:** McKinsey Global Survey on AI, fielded 25 June – 29 July 2025; report November 2025.
- **Sample:** **1,993** participants, 105 countries, all organisation sizes.
- **Benchmarks (verbatim context):**
  - "**88 percent** report regular AI use in at least one business function, compared with **78 percent** a year ago."
  - "**62 percent** of respondents say their organizations are at least experimenting with AI agents"; **23%** are scaling an agentic system somewhere in the enterprise, a further **39%** experimenting.
  - In any single business function, **no more than 10%** of organisations are scaling AI agents; for product and/or service development specifically, roughly **three-quarters of respondents are not using AI agents at all** (per McKinsey's function-level exhibit, as summarised by Colab Software's reading of the report).
  - Only **39%** report any EBIT impact attributable to AI, most of it <5%; ~**5.5%** are "high performers" with >5% EBIT impact and "significant value."
- **Grade / bias:** **B** — primary report text read via the publisher's PDF mirror; one function-level figure is second-hand from the exhibit.
- **So what for PrismOS:** Calibrates the SPARK / AI-adoption module: enterprise AI *use* is near-universal (88%) but AI *in product development* is early (agents ≤10% scaling). PrismOS's decision to exclude the AI-adoption project from Average Ps is consistent with treating AI projects as a distinct, immature class — the benchmark supports keeping that separation and labelling it.

## 8. McKinsey — Global Survey on Corporate Venture Building, 6th edition (2025)
- **Publisher / citation:** McKinsey Business Building Practice, October 2025.
- **Sample:** **715** senior managers and C-level executives, 66 nations, companies with ≥$100M revenue; fielded 13–28 May 2025.
- **Benchmarks (verbatim):**
  - "**47 percent** say that new ventures launched in the past five years had met or exceeded expectations" (up from 43–44% in prior years).
  - "**61 percent** of respondents say their new ventures have crossed **$10 million** in annual revenue, up from 45 percent in 2023."
  - Ventures launched in the past five years contribute **~12% of enterprise-wide revenue** today; respondents expect **~19% within five years** (per McKinsey's survey reporting as summarised in trade coverage).
  - New-venture building is a top-five priority for **58%** of experienced venture builders.
- **Grade / bias:** **B−** — primary McKinsey page read; the 12%/19% revenue figures reached via secondary summary of the same survey.
- **So what for PrismOS:** A transformational/radical-bucket reality check: even dedicated corporate ventures meet expectations only ~half the time — supporting *lower* default Ps for transformational projects and a portfolio-balance view that expects the transformational bucket to under-deliver on hit rate while carrying revenue upside (12% of revenue today from ≤5-year-old ventures).

## 9. BCG — *Most Innovative Companies 2025: In Disruptive Times, the Resilient Win* (2025)
- **Publisher / citation:** Boston Consulting Group, June 2025 (20-year retrospective of the MIC series, 2005–2024 surveys).
- **Sample:** Two decades of BCG Global Innovation Surveys plus the 50 Most Innovative Companies lists since 2005; financial analysis of listed firms.
- **Benchmarks (verbatim):**
  - "Top innovators outperformed the broader market by **2.4 percentage points annually** on average" (TSR, over the 20-year analysis).
  - "innovation has remained a top-three priority for **64% to 83%** of firms every year" (range across 2005–2024).
  - "From 2021 to 2024, the proportion of executives who said that they see their companies as innovation leaders **declined by 24 percentage points**."
  - "despite continued high R&D spending, the report found **no consistent link between R&D investment and TSR**."
- **Grade / bias:** **B** — primary BCG press release and report PDF read.
- **So what for PrismOS:** Supports PrismOS's core design choice to rank by ECV/PI rather than by R&D spend, and gives the Methodology/landing layer a defensible "why innovate" stat (+2.4pp TSR). The self-rated-leadership decline is a caution against self-scored maturity inputs — relevant to PRISM's self-assessment design.

## 10. BCG — *Most Innovative Companies 2023: Reaching New Heights in Uncertain Times* (2023)
- **Publisher / citation:** Boston Consulting Group, May 2023.
- **Sample:** BCG global innovation survey 2023 (company-level; n not stated on the landing page).
- **Benchmarks (verbatim context):**
  - "**79%** of companies ranked innovation among their top three priorities, up from 75% in 2022" (and below the 82% high of 2019).
  - "more than **40%** expect to significantly increase spending this year."
  - "**61%** of surveyed companies reported having invested in artificial intelligence (AI), more than any other technology, but only **45%** of those companies translated their use of AI into business impact" (as reported in BCG's own press coverage of the report).
  - The top 50 innovators outperform the MSCI World Index by **3.3 percentage points per year** on shareholder return.
- **Grade / bias:** **B−** — primary BCG publication page read; the 61%/45% AI figures are from BCG-attributed press summary (ADIPEC republishing BCG's release).
- **So what for PrismOS:** A pre-agentic AI-in-innovation baseline for SPARK: in 2023 most innovators had *invested* in AI but fewer than half of investors saw business impact — a prior for discounting AI-project Ps and for SPARK's readiness gating.

## 11. BCG — *From Potential to Profit with GenAI* (2024)
- **Publisher / citation:** Boston Consulting Group, January 2024.
- **Sample:** **1,400+** C-suite executives, 50 markets, 14 industries.
- **Benchmarks (verbatim):**
  - "**89%** of executives rank AI and GenAI as a top-three tech priority for 2024"; "**85%** say that they will increase their spending on AI and GenAI in 2024"; **71%** plan to increase overall tech investment (up from 60% in 2023).
  - "**66%** of leaders are ambivalent or dissatisfied with their progress on AI and GenAI"; "only **6%** have begun upskilling in a meaningful way."
  - "**54%** of leaders expect AI to deliver cost savings in 2024"; of companies investing >$50M in AI/GenAI, **21%** have trained more than a quarter of their people (vs. 6% overall).
- **Grade / bias:** **B** — primary BCG publication page read.
- **So what for PrismOS:** SPARK calibration: stated AI priority (89%) vastly exceeds organisational readiness (6% meaningful upskilling). Supports a SPARK design where *adoption intent* scores low-weight and *capability/readiness* evidence gates the AI-project Ps uplift.

## 12. PwC Strategy& — *Global Innovation 1000* (2018, 14th edition)
- **Publisher / citation:** PwC's Strategy&, 2018 Global Innovation 1000 study and press release.
- **Sample:** The **1,000 largest public corporate R&D spenders** worldwide; plus an executive survey (562 participants in the 2017 edition).
- **Benchmarks (verbatim):**
  - "Annual worldwide corporate R&D spending increased by **11%** in 2018, totaling **$782bn**"; "R&D intensity … remains at an all-time high of **4.5%**" of sales.
  - "**88 companies** worldwide … were assessed as 'high-leverage innovators'" (outperforming industry peers on seven financial metrics over five years while spending less on R&D as a share of sales); their sales growth was **2.6×** that of other companies.
  - "There is **no long-term correlation** between the amount of money a company spends on its innovation efforts and its overall financial performance" (the study's recurring headline finding).
  - "**77%** of fastest growing firms say their innovation strategies are highly aligned with their business strategies, compared with **54%**" of others; need seekers report strategy alignment at **84%** vs. 48% (market readers) / 53% (technology drivers).
- **Grade / bias:** **B** — primary Strategy& study page and press release read. Note: the series was discontinued after 2018 — do not present as current.
- **So what for PrismOS:** Independent corroboration (with BCG §9) for ranking on expected value/PI rather than spend, and a benchmark for the Strategy/Strategic-Fit side of PRISM: strategy–innovation alignment separates high performers (77–84% vs ~50%) — supports keeping Strategic Fit as a scored, weighted criterion rather than a narrative field.

## 13. Bain & Company — "Engines of Adaptation" (Allen, Founder's Mentality series, 2016)
- **Publisher / citation:** Bain & Company (James Allen), published via Forbes/Bain Insights.
- **Sample:** Framework piece; no survey n (draws on Bain's Founder's Mentality research).
- **Benchmarks (verbatim):**
  - "I advocate a **70:20:10 resource allocation**. Engine 1 … requiring **70%** of the organization's time. … Searching for adjacencies should absorb another **20%** … The final **10%** should go to identifying and developing Engine 2."
- **Grade / bias:** **C** — consultant framework/advocacy, not a benchmark survey. Included because it is the most-cited practitioner source for core/adjacent/transformational splits.
- **So what for PrismOS:** One of the two canonical anchors (with §14) against which the 45/35/15/5 bucket targets look transformational-heavy. If PrismOS keeps 45/35/15/5, the UI should state it is a deliberate deviation from the 70/20/10 practitioner norm.

## 14. Nagji & Tuff — "Managing Your Innovation Portfolio" (Harvard Business Review, May 2012)
- **Publisher / citation:** Bansi Nagji & Geoff Tuff (Monitor Group; Tuff later Deloitte), *Harvard Business Review*, May 2012 — the Innovation Ambition Matrix paper.
- **Sample:** Companies in industrial, technology and consumer-goods sectors (allocation/performance analysis; exact n not stated in the article).
- **Benchmarks (verbatim):**
  - "Companies that allocated about **70%** of their innovation activity to core initiatives, **20%** to adjacent ones, and **10%** to transformational ones **outperformed their peers**."
  - Returns invert the allocation: "Core innovation efforts typically contribute **10%** of the long-term, cumulative return on innovation investment; adjacent initiatives contribute **20%**; and transformational efforts contribute **70%**."
  - Caveat in the paper itself: "not … a magic formula for all companies; … simply an average allocation."
- **Grade / bias:** **B−** — HBR practitioner research, primary text read via the authors' posted copy; consultancy-originated but empirically framed.
- **So what for PrismOS:** The strongest single citation for the Strategic Buckets page: it both challenges the 45/35/15/5 *input* split and supports PrismOS showing an *expected-return* view alongside it (transformational ≈10% of resources, ≈70% of long-run return). Ideal pairing: bucket targets in resources (70/20/10 default) + a returns-weighted bubble view.

## 15. Deloitte — *State of Generative AI in the Enterprise*, Q4 2024 (2025 release)
- **Publisher / citation:** Deloitte AI Institute, survey fielded July–September 2024; report January 2025.
- **Sample:** **2,773** AI-savvy business and technology leaders, 14 countries, six industries.
- **Benchmarks (verbatim context):**
  - "**74%** of surveyed leaders said their **most advanced** generative-AI initiative was meeting or exceeding ROI expectations"; **20%** reported ROI above 30% for that initiative. (Note the scope: the *best* initiative, not the portfolio.)
  - More than two-thirds expected **30% or fewer** of their GenAI experiments to be fully scaled within the following 3–6 months.
  - Share of organisations' most advanced scaled GenAI initiatives by function: IT **28%**, operations **11%**, marketing **10%**, customer service **8%**, **R&D 7%**, **product development 6%**, sales 5% (as tabulated from the report by secondary readers).
- **Grade / bias:** **B−** — primary report series; the 74%/20% figures verified against Deloitte's reporting, the function split is second-hand from the report's exhibit.
- **So what for PrismOS:** Two SPARK-relevant priors: (1) product development hosts only ~6% of firms' most advanced GenAI work — AI-in-NPD is a laggard function, so AI-adoption projects deserve conservative Ps; (2) a live example of survivorship framing (74% = best initiative only) — a warning template for how PrismOS should label its own "Hit Rate" (portfolio-wide, not best-project).

## 16. Gartner — AI scaling & ROI survey (press release, 1 September 2026)
- **Publisher / citation:** Gartner, Inc. newsroom press release, 1 Sept 2026.
- **Sample:** **1,303** respondents (functional leaders), organisations with ≥$50M annual revenue; fielded January–April 2026.
- **Benchmarks (verbatim):**
  - "Only **22%** of organizations have successfully scaled AI across multiple business units or adopted an AI-first approach."
  - Functional leaders "dedicat[ed] an average of **12%** of their functional budgets to AI in 2025"; **85%** plan to increase spending in 2026; **11%** of organisations are "entirely unaware of what their function spent on AI in 2025."
  - "High performers – companies that constantly track ROI of AI initiatives, treat AI as a portfolio of value and regularly assess project performance and reallocate or discontinue underperforming initiatives – reported positive returns in **81%** of their AI initiatives," while low performers did not know the ROI of 29% of theirs.
- **Grade / bias:** **B−** — analyst-house press release (primary); full report paywalled, so only release-level figures are verifiable.
- **So what for PrismOS:** The most PrismOS-shaped finding in this lane: portfolio discipline (track ROI, reallocate, *discontinue underperformers*) is exactly the behaviour associated with 81% positive-return initiatives. Supports PrismOS's gate/kill mechanics for AI projects specifically, and gives SPARK a 2026 adoption ceiling: only ~1 in 5 firms has scaled AI across units.

## 17. Innovation Leader / KPMG — *Benchmarking Innovation Impact* (2018 & 2020 editions)
- **Publisher / citation:** Innovation Leader LLC, sponsored by KPMG LLP (US); 2018 edition and 2020 edition (2019 survey data).
- **Sample:** 2018: **270+** global companies; 2020: **215** corporate-innovation respondents, including ~25 self-assessed "role model" companies.
- **Benchmarks (verbatim context):**
  - 2018: "nearly **42 percent** of respondents said that an obstacle to innovation is the inability to act on signals critical to the future of the business" — second only to leadership support as an enabler/obstacle pair.
  - The series benchmarks innovation budgets, staffing, metrics and scaling challenges; its recurring structural finding is that most corporate innovation teams report to a single function and are measured on activity rather than financial outcomes (see the Financial Metrics section of the 2020 report).
- **Grade / bias:** **C+** — sponsored benchmarking (KPMG sells innovation consulting); samples are self-selected corporate innovators.
- **So what for PrismOS:** Supports a "signals acted on" / decision-throughput KPI (gates that produce decisions — cf. §2's "half of gate meetings produce no decisions") and cautions that PrismOS's default KPI set should privilege financial outcomes (ECV realised, hit rate) over activity counts (ideas submitted, projects active).

## 18. Planview — *6th Product Portfolio Management Benchmark Study* (2018)
- **Publisher / citation:** Planview, Inc., "Innovate in the Digital Era" benchmark infographic/report, 2018.
- **Sample:** **450+** product development professionals.
- **Benchmarks (verbatim):**
  - "**77%** report their product portfolio is **not aligned** to deliver against the innovation strategy."
  - "**44%** of organizations are struggling with 'Too much work for resources' and 'Decisions that go back and forth' as their top pain points."
  - "**34%** [report] missing time to market" as a measurable negative impact; **33%** have "no consistent and transparent way to measure" portfolio performance; data is siloed (46%) or uncaptured (34%).
  - Only "**23%** report their ability to accurately manage and forecast resource capacity as 'excellent'."
  - **57%** of companies were actively delivering, researching or developing smart, connected products.
- **Grade / bias:** **D+** — **vendor study**: Planview sells portfolio-management software; the pain-point framing markets the remedy. Sample is self-selected PPM-interested professionals. Directional only.
- **So what for PrismOS:** Despite the bias, the 77% strategy-misalignment and 44% over-subscription figures are the practice-layer justification for PrismOS's two headline features (strategic buckets + PI ranking under resource constraint). Use as directional support in marketing/methodology copy, never as a numeric default.

## 19. Planview — *Project to Product: State of the Industry Report* (2023)
- **Publisher / citation:** Planview, Inc., 2023 (foreword by Dr. Mik Kersten).
- **Sample:** Survey of **326** respondents plus systems data from **3,600+** product value streams in 34 large enterprises.
- **Benchmarks (verbatim context):**
  - "only **8%** of organizations have successfully operationalized their project to product transformation"; **92%** "do not have the foundation for a product-oriented model."
  - "**40%** of digital innovation work from IT and engineering teams [is] wasted due to shifting priorities at the C-level."
- **Grade / bias:** **D+** — vendor report built around Planview's Flow Framework; the systems data (3,600 value streams) is a genuine asset, the framing is not neutral.
- **So what for PrismOS:** A waste/priority-churn benchmark (40%) that supports PrismOS's Hold/Recycle gate states and re-prioritisation audit trail: portfolios churn, and the tool should make reallocation visible rather than pretend the plan was stable.

## 20. Nielsen BASES — "Three Common Causes of Innovation Failure" (2018)
- **Publisher / citation:** Nielsen (BASES), insights article, 2018, drawing on the BASES concept/launch database.
- **Sample:** BASES database of FMCG initiatives ("approximately **80–85%** of all fast-moving-consumer-good launches" fail, per the post-mortem framing in the paper).
- **Benchmarks (verbatim):**
  - "approximately **80–85%** of all fast-moving consumer goods (FMCG) launches fail" (BASES post-mortem population).
  - "initiatives with strong product performance are **15 times more likely** to succeed in market than those with poor performance."
  - Initiatives BASES deems "not ready" on product-driven dimensions but which launch anyway "have an **80% failure rate** in-market"; the strong-vs-weak product-experience gap "can result in sales difference of **30% in year one**."
  - "only **5%** of concepts that lack broad appeal will deliver average incrementality."
- **Grade / bias:** **C** — vendor research house (Nielsen sells BASES testing); FMCG-only, and its 80–85% failure figure uses a strict commercial-survival definition that conflicts with PDMA/PDI's ~40% failure framing — the two are measuring different things (SKU survival vs. project success vs. targets).
- **So what for PrismOS:** Two uses: (1) a sector warning — any CPG preset in PrismOS should start from far lower base-rate Ps than the cross-industry ~55%; (2) the 15× product-performance effect independently corroborates Cooper's Product Advantage factor (Table 1's dominant column) from a completely separate dataset — good Methodology-page material, with the definition caveat attached.

---

## Cross-cutting synthesis for the builder

1. **Success-rate priors converge.** Neutral sources (PDMA 61% of launches; PDI/APQC 53.2% of development projects; Cooper/APQC ~60%) put the average business's success rate at **53–61%**, best performers at **70–82.5%** *(corrected 2026-12-15, report 32: these ranges mix two denominators; 61% and 82.5% count launched products, 53.2% and 70.0% count projects entering Development)*. Any PrismOS default, demo or preset implying >80% typical success contradicts the practice layer.
2. **Kill rate is the most mis-set default.** Observed kills of development projects: **20.3% average, 5% top-quartile, 30–40% worst**. A 30–50% "healthy band" inverts the evidence unless the denominator is ideas, not development projects. Fix the definition first, then the band.
3. **On-time has two incompatible benchmarks** (44.4% projects delivered on time vs. 75% median launches on time). PrismOS must pick the event it measures and cite that one.
4. **Bucket targets conflict with the practitioner norm** (70/20/10 resources, Nagji & Tuff + Bain). Both are resource shares (the 45/35/15/5 values are demo seed data, not app defaults) — the deviation is in the split, not the units.
5. **Time-to-market:** 18.4 months is the observed average idea-to-launch; the app's TTM tile carries no target, and a 365-day *median* target would be a top-quartile aspiration if one were set.
6. **AI-in-NPD is early everywhere it is measured** (McKinsey: 88% use AI somewhere, ≤10% scaling agents in product development; Deloitte: product development hosts 6% of most-advanced GenAI initiatives; Gartner: 22% scaled AI across units). SPARK should treat AI projects as a separate, conservatively-scored class — which the app already half-does by excluding them from Average Ps.
7. **Vendor numbers (SGI 63–78%, Planview pain points, Nielsen 80–85% FMCG failure) are framing devices**, each selling the remedy. They are catalogued here with grades C to D+ and should never silently become app defaults.

*Prepared for the PrismOS innovation-research pass, Lane D. Companion file: `lane-D-sources.csv` (20 rows, same source set).*
