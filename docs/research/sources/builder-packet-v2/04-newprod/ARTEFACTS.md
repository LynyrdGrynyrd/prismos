# NewProd — Recovered Artefacts for a Rebuild (Lane 2: worked examples, instruments, book/handbook material)

Compiled 2026-12-15. All sources obtained by legal routes only (author-posted copies in the owner's library, university repositories, publisher/author pages, the live vendor page). The local copies are the owner's and are not in this repository (§9).

## 0. Bottom line — the model is rebuildable, almost completely

The published record contains **everything needed to re-implement NewProd**, for both generations:

| Component | Original model (1981/1985) | Refined commercial model (1992) |
|---|---|---|
| Questionnaire | ✅ All **48 items verbatim** (Cooper 1981, Appendix) | ✅ All **30 questions verbatim with scale anchors** (Cooper 1992, Appendix A) |
| Factor structure | ✅ 13 factors, % variance, and **factor loadings** for every loading variable (1981, Tables I–II) | ✅ 9 factors named + described (1992, Table 1) |
| Scoring equation | ✅ Full regression: 8 coefficients + constant, R², F, std. error (1981 Table III = 1985 Table 1) | ✅ 9 regression coefficients + constant (1992, Table 1) |
| Score → probability | ✅ Recovered: **t-conversion, t = PS / 2.73** (1981, p.59 fn 9) — verified numerically against 9 published score/probability pairs (§2.6, §3.4) | ⚠️ Conversion is published only in Cooper 1981 (fn 9); applying it to the 1992 Ceram output is **our inference** — the 1992 paper prints no SE and no conversion. At divisor 2.73 it matches four of the five printed Ceram percents exactly and the mean evaluator within 0.76 pt (82.24% computed vs 83% printed). Any divisor in [2.664, 2.700] reproduces all five whole percents; 2.73 is outside that interval, so exact reproduction of the mean evaluator is not claimed (§3.4) |
| Worked examples | ✅ A.C. motor control case: factor scores for 3 evaluators → product scores → probabilities; **our recomputation reproduces the paper** (§2.5) | ✅ "Ceram" case with reproduced computer output: factor percentiles, per-evaluator scores/probabilities, sensitivity analysis (§3.3) |
| Independent test data | ✅ Dutch test: 19 cases with predicted vs actual product scores (§4) | — |
| NOT published | ❌ The exact **factor-score coefficient matrix** (48 items → 13 factor scores). Loadings (Table II) are the published substitute. | ❌ The **30 × 9 factor-score coefficient matrix** — the paper says explicitly "(not shown here)". ❌ Raw case data (195 / 179 cases). |

So a faithful rebuild = questionnaire + factor scores computed from loadings (or a re-estimated PCA on synthetic/own data) + published regression + t-conversion. The only estimated (not recovered) step is item→factor scoring, exactly as with PRISM's Ps.

---

## 1. Provenance and versions — do not conflate

- **Research instrument (1979 study):** 80 characteristics rated per project; 48 of them "known at the outset of the project" were used for the screening model (Cooper 1985, p.37). Sample: mail survey, 177 randomly selected Canadian industrial firms → 103 firms replied (69% effective response); each reported one clear success + one clear failure launched within the past 5 years → **195 cases (102 successes, 93 failures)**; success rated −5…+5 on profitability vs the firm's minimum acceptable level (Cooper 1981, p.56).
- **Original model (1981/1985):** 48 items → 13 factors → 8-factor regression. This is the version Bronnenberg & van Engelen tested and the one with full loadings published.
- **Refined model (1992):** "brute force" backward elimination (remove one variable, re-run factor analysis + regression, check explanatory power) cut 48 → **30 questions, 9 factors, "still 40% variance explained"** (Cooper 1992, p.116). This is the version sold as software (NewProd, later NewProd™ 3000).
- Naming variants in secondary sources: WIAT's paper lists factor 8 as "product customization or specialization" and factor 4 as "economic advantage"; Bronnenberg's Table 1 prints factors 4 and 8 in the opposite orientation to Cooper 1985 (see §2.4) — these are the same factors scored in opposite directions, not different models.

---

## 2. The original model — Cooper (1981) IEEE Trans. Eng. Mgmt EM-28:54–61; Cooper (1985) JPIM 2:34–44

Local files: the owner's copies of the 1981 paper and the 1985 paper (not in this repository).

### 2.1 The 48 screening items — VERBATIM (Cooper 1981, Appendix, pp.60–61)

Rated agree/disagree on 0–10 scales. Grouped as printed in the Appendix.

**Resource Compatibility (8)** — stem: "Our company's … were more than adequate for this project":
1. financial resources
2. R&D skills and people
3. engineering skills and people
4. marketing research skills and people
5. management skills
6. production resources or skills
7. salesforce and/or distribution resources and skills
8. advertising and promotion skills and resources

**Project Characteristics (10)**
9. "Our product was highly innovative — totally new to the market."
10. "Our product was a very high technology one."
11. "Our product was a 'big ticket item' — it sold for a very high per-unit price."
12. "Our product was mechanically and/or technically very complex."
13. "The product idea came to us from the marketplace, as opposed to in-house lab or technical work (10 = marketplace; 0 = in-house)."
14. "The product specifications — exactly what the product should be — were very clear from the beginning of the project."
15. "The technical aspects — exactly how the technical problems would be solved — were very clear from the beginning."
16. "Our product was a custom product — designed for each customer — as opposed to a standard product (10 = custom; 0 = standard)."
17. "Our product was a defensive introduction to maintain our market share in this market as opposed to gaining share or new customers (10 = defensive; 0 = offensive)."
18. "Relative to our other product introductions in Canada, the expenses and investment incurred up to the first sale of the product were considerably greater (10 = considerably less)" [anchor as printed — apparently reversed in the original]

**Newness to Firm (8)**
19. "The potential customers for this product were totally new to our company."
20. "The product class itself was totally new to our company."
21. "We had never made or sold products to satisfy this type of customer need or use before."
22. "The nature of the production process was totally new to our company."
23. "The technology required to develop the product (R&D) was totally new to our company."
24. "The distribution system and/or type of salesforce for this product was totally new to our company."
25. "The type of advertising and promotion required was totally new to our company."
26. "The competitors we faced in the market of this product were totally new to our company."

**Nature of Product (7)**
27. "Compared to competitive products, our product offered a number of unique features or attributes to the customer."
28. "Our product was clearly superior to competing products in terms of meeting customers' needs."
29. "Our product permitted the customer to reduce his costs, when compared to what he was then using."
30. "Our product permitted the customer to do a job or do something he could not presently do with what was available."
31. "Our product was of higher quality — tighter specifications or stronger or lasted longer or more reliable, etc., than competing products."
32. "Our product was priced considerably higher than competing products (10 = much higher; 0 = much lower)."
33. "We were the first into the market with this type of product."

**Nature of Market (15)**
34. "There were many potential customers for this product — a mass market — as opposed to one or a few customers (10 = mass market; 0 = one customer)."
35. "Potential customers had a great need for this class of product."
36. "There was only a 'potential demand' for this product class — no market existed at the time of introduction."
37. "The dollar size of the market (either existing or potential) for this product was very large."
38. "The market for this product was growing very quickly."
39. "Competing products (or whatever the customer was then using) were very similar to each other — a high degree of product homogeneity."
40. "The market was a highly competitive one."
41. "The market was characterized by intense price competition."
42. "There were many competitors in this market."
43. "There was a strong dominant competitor — with a large market share — in the market."
44. "There was a high degree of loyalty to existing (competitors') products in this market."
45. "Potential customers were very satisfied with the products they were then using (competitors' products)."
46. "New product introductions by competitors were frequent in this market."
47. "Users' needs change quickly in the market — a dynamic market situation."
48. "Government legislation, rules, standards, etc., play an important role in the design and testing of products for this market."

### 2.2 The 13 factors and variance explained (Cooper 1981, Table I, p.56)

Principal factors with iterations, Varimax rotation, SPSS; eigenvalues > 1.0; 13 factors explain **69.3%** of the variance of the 48 variables. (% = share after Varimax rotation, as printed.)

| # | Factor | % var. |
|---|---|---|
| 1 | Newness to the Firm | 19.6 |
| 2 | Overall Project/Company Resource Compatibility | 17.2 |
| 3 | Product Superiority and Uniqueness | 12.3 |
| 4 | Market Competitiveness | 11.3 |
| 5 | Product Technical Complexity and Magnitude | 8.9 |
| 6 | Product Uniqueness and Innovativeness (First to Market) | 6.1 |
| 7 | Competitive Strength | 4.9 |
| 8 | Market Need, Growth and Size | 4.8 |
| 9 | Product Determateness | 3.6 |
| 10 | Production and Technological Newness | 3.4 |
| 11 | Technical Resource Compatibility | 2.9 |
| 12 | Product Customness/Specialization | 2.7 |
| 13 | Economic Advantage of Product (lack of) | 2.1 |

### 2.3 Factor loadings (Cooper 1981, Table II, p.57) — variables loading on each factor

Only the loadings printed in Table II are listed (the paper's "higher loadings"). Item numbers refer to §2.1.

- **F1 Newness to the Firm:** new customers 0.696 · new product class 0.759 · new types of customer needs 0.742 · production process new 0.398 · product technology new 0.413 · new distribution/sales force 0.745 · new advertising/promotion 0.732 · new competitors 0.664
- **F2 Overall Project/Company Resource Compatibility:** financial resources 0.563 · R&D resources 0.405 · engineering skills 0.427 · marketing research skills 0.790 · managerial skills 0.798 · production resources 0.402 · salesforce/distribution 0.785 · advertising/promo skills 0.698
- **F3 Product Superiority & Uniqueness:** highly innovative product 0.422 · unique features 0.772 · superior to competing products 0.845 · customer reduces costs 0.431 · unique task for customer 0.538 · higher quality 0.745
- **F4 Market Competitiveness:** highly competitive market 0.780 · intense price competition 0.793 · many competitors 0.754 · many new product introductions 0.475 · changing user needs 0.400
- **F5 Product Technical Complexity & Magnitude:** high technology product 0.845 · high per-unit price ("big ticket") 0.616 · mechanically/technically complex 0.877
- **F6 Product Uniqueness & Innovativeness (First to Market):** highly innovative/new to market 0.642 · unique task 0.458 · first in market 0.676 · potential demand only 0.488
- **F7 Competitive Strength:** dominant competitor exists 0.539 · high loyalty to competitive products 0.843 · customers satisfied with competitors' products 0.534
- **F8 Market Need, Growth & Size:** great customer need 0.521 · large market size ($ volume) 0.673 · high growth market 0.704
- **F9 Product Determateness:** product clearly specified by market 0.881 · technical solution clear at outset 0.698
- **F10 Production & Technological Newness:** (did not) have compatible production resources −0.423 · production process new 0.702 · product technology new 0.578
- **F11 Technological Resource Compatibility:** compatible R&D resources 0.755 · compatible engineering skills 0.712
- **F12 Product Customness/Specialization:** market-derived idea 0.251 · custom product 0.432 · (no) mass market −0.627
- **F13 Economic (Dis)Advantage of Product:** product did (not) let customer reduce costs −0.436 · product priced higher than competing product 0.613

Implementation note (1981, p.59): "the measurement of 48 characteristics for each project; the reduction of the variables to 13 factors using factor score coefficients; and the computation of a product score using the regression equation developed." The factor-score coefficient matrix itself is not printed — loadings above are the published basis for reconstructing factor scores.

### 2.4 The scoring equation — BOTH printed versions, and the sign discrepancy resolved

**Cooper (1981), Table III, p.58** (factor IDs are the 1981 factor numbers):

| Factor | Coefficient | Std. coeff. | F |
|---|---|---|---|
| 3:PSU Product Superiority & Uniqueness | **1.744** | 0.463 | 68.7 |
| 2:RC Overall Project/Co. Resource Compatibility | **1.138** | 0.307 | 30.0 |
| 8:MN Market Need, Growth & Size | **0.801** | 0.199 | 12.5 |
| 13:ED Economic (Dis)Advantage of Product | **−0.772** | −0.179 | 10.2 |
| 1:NF Newness to the Firm | **−0.354** | −0.956 * | 2.9 |
| 11:TC Technological Resource Compatibility | **0.342** | 0.088 | 2.5 |
| 4:MC Market Competitiveness | **−0.301** | 0.080 * | 2.0 |
| 12:PC Product Customness/Specialization | **−0.225** | −0.054 | 0.9 |
| Constant | **0.328** | | |

R² = 0.420, adjusted R² = 0.395, F(8,186) = 16.83, Std. Error = 2.73.
\* Printed as shown in both the 1981 original and Bronnenberg's reprint; the NF standardized coefficient (−0.956 with F = 2.9) and the MC sign (+0.080 against a −0.301 coefficient) are internally inconsistent — almost certainly typos in the original that propagated. The unstandardized coefficients are consistent across all three printings and are what the worked example verifies (§2.5).

**Cooper (1985), Table 1, p.39** prints the identical equation with two factors re-oriented and re-named: "economic advantage of product to end user" **+0.722** (items: reduces customers' costs; priced lower than competing products) and "product scope" **+0.225** (items: market-derived idea; not a custom product — mass appeal; mass market). Note the coefficient also differs in digits: **0.722 (1985) vs 0.772 (1981)** for the economic factor — the 1985 printing's 0.722 is a misprint of 0.772 (1981; reprinted identically in Bronnenberg & van Engelen 1988, with identical F = 10.2; the difference is a digit substitution, not a transposition). Bronnenberg & van Engelen's Table 1 (1988, p.323) matches the **1981** orientation and digits exactly (−0.772, −0.225), i.e. the Dutch test ran the 1981 version. The 1985 Table 1 also lists the items loading on each of the 8 factors (same content as §2.3 restricted to the 8 retained factors).

**Product Score** = Σ (coefficient × factor score) + 0.328, where factor scores are standardized (zero = neutral; the 1985 example's factor scores run roughly −2 to +1.3). Score −5…0 → predicted failure; 0…+5 → predicted success (Bronnenberg 1988, p.322). Typical clear-cut success ≈ **+3.0**, typical clear-cut failure ≈ **−3.0** (Bronnenberg 1988, p.324).

### 2.5 Worked example #1 — the A.C. motor control project (Cooper 1985, Tables 2–4, pp.41–42)

A (disguised) new A.C. motor control, evaluated by 3 evaluators on the 48 questions, each rating also carrying a 0–10 confidence; factor scores below are the computer output (Table 2). Factor order: 1 Product superiority/quality, 2 Economic advtg to user, 3 Overall company–project fit, 4 Technological compatibility, 5 Newness to the firm, 6 Market need/growth/size, 7 Market competitiveness, 8 Product scope.

| Factor | Ev. 1 | Ev. 2 | Ev. 3 | Mean wt'd evaluator | SD |
|---|---|---|---|---|---|
| 1 | 1.17 | 1.11 | 1.33 | 1.19 | 0.10 |
| 2 | −0.25 | −0.44 | −0.98 | −0.49 | 0.31 |
| 3 | −0.05 | 0.16 | −0.61 | −0.16 | 0.32 |
| 4 | −0.20 | 0.04 | −0.55 | −0.19 | 0.24 |
| 5 | −0.36 | −0.15 | −0.22 | −0.24 | 0.09 |
| 6 | 0.88 | 1.36 | 0.01 | 0.88 | 0.56 |
| 7 | −2.05 | −2.11 | −1.03 | −1.82 | 0.50 |
| 8 | 1.00 | 1.05 | 0.60 | 0.90 | 0.20 |

Table 3 impact labels (mean evaluator): F1 strong positive; F2 negative; F3 marginal (negative); F4 marginal (negative); F5 marginal (positive); F6 strong positive; F7 positive; F8 marginal (positive).

**Table 4 — product scores and probabilities:** Evaluator 1 (R. Booth) **3.71 → 91.3%**; Evaluator 2 (C. Clayton) **4.12 → 93.5%**; Evaluator 3 (G. Franks) **1.55 → 71.5%**; Mean weighted evaluator **3.32 → 88.8%**.

✅ **Verification (ours, 2026-12-15; corrected):** the A.C. motor case reproduces only with **0.772**: applying the §2.4 equation to the mean-evaluator factor scores gives PS = **3.318** against the printed 3.32. With the 1985 printing's 0.722 the case gives 3.343 — the earlier "3.34 vs 3.32, rounding" gloss in this file was the misprint computation and is withdrawn. Per evaluator, 0.772 is closer on all four rows with small sign-mixed errors; 0.722 is biased positive on all four.

### 2.6 Score → probability conversion — RECOVERED

Cooper (1981), p.59, footnote 9: "Positive is success; negative is failure; the computed t value, using a prediction interval of 2.73, yields the probabilities." I.e. **t = Product Score / 2.73** (2.73 = the regression standard error), probability of success = CDF of Student's t (df = 186) at t.

✅ **Verification (ours):** t-CDF(PS/2.73, df 186) reproduces the 1985 example's four probabilities to ≤0.1 pt (3.71→91.2 vs 91.3 printed; 4.12→93.4 vs 93.5; 1.55→71.5 vs 71.5; 3.32→88.7 vs 88.8). For the 1992 Ceram probabilities the same conversion is **our inference** (the 1992 paper prints no SE and no conversion): at divisor 2.73 it matches four of five printed percents exactly and the mean evaluator within 0.76 pt (§3.4). Cooper (1985, p.42) describes it only as "calibrating against our past cases — the almost 200 known successes and failures."

### 2.7 Validation numbers (original model)

- Cross split-half: predictive abilities **85.6% and 82.7%** for the two half-sample models (Cooper 1981, text at Table IV).
- Full-sample classification (1981, Table IV): of 195 cases — predicted success 109 (90 actual successes, 19 actual failures); predicted failure 86 (12 actual successes, 74 actual failures). P(Success | Predicted Success) = 0.826.
- Cooper (1985, p.38): "the model accurately predicted successes 82.6% of the time and failures 86.0% of the time, for an overall predictive ability of 84%."

### 2.8 Operating procedure (Cooper 1985, pp.40–41) and software

1. Up to 10 evaluators selected (mix of project insiders and informed outsiders; multidisciplinary — one chemical company used Sales, Marketing, Product Management, Engineering, R&D, Production, Finance).
2. Preliminary briefing session — descriptive only; evaluators may ask questions but are "discouraged from offering opinions about its pros and cons."
3. Each evaluator independently rates the project on each of the 48 items (statement form, disagree/agree 0–10) **plus a 0–10 confidence score per item**.
4. Model administrator collects the forms and forwards them for NewProd data processing.
5. Debriefing meeting on the computer output: disagreements flagged, the 8 factor scores discussed, product score and likelihood of success reviewed per evaluator and for the "average evaluator."

Software (1985, p.40): "Both batch and user friendly interactive programs for an IBM-PC have been written for NewProd." In the Dutch test the software was "the first version of the NewProd software… distributed by Centre d'Innovation Industrielle Montréal (CIIM)" (Bronnenberg 1988, p.325).
Build-your-own recipe (1985, p.40, 7 steps): develop screening items → sample of past successes/failures in your firm → evaluators rate past projects → factor analysis + regression/discriminant analysis → validate (cross split-half or new cases) → write the software → establish an in-firm procedure starting with a teaching seminar.


---

## 3. The refined commercial model — Cooper (1992) "The NewProd System: The Industry Experience," JPIM 9:113–127

Source: ResearchGate author upload; DOI 10.1016/0737-6782(92)90003-U. Journal pages cited below.

### 3.1 The 30-question questionnaire — VERBATIM (Appendix A, pp.125–126)

Instructions as printed: "Remember — two answers per question: a rating (0–10)… and your confidence (0–10) in your rating." Scale column heads: Strongly Disagree … Strongly Agree, plus a Confidence column. Anchors in parentheses are printed under each question.

**Resources required (Q1–8)** — stem "…are more than adequate for this project (10 = far more than adequate; 0 = far less)": Q1 financial resources · Q2 R&D skills & people · Q3 engineering skills & people · Q4 marketing research skills & people · Q5 management skills · Q6 production resources or skills · Q7 salesforce &/or distribution resources & skills · Q8 advertising & promotion resources & skills. (Intro note: resources may be subcontracted/outside; "be careful to be realistic [about] the availability and quality of these outside resources.")

**Nature of Project (Q9–11)**
- Q9. "Our product is highly innovative — totally new to the market (10 = totally new; 0 = a direct copy)."
- Q10. "The product specifications — exactly what the product will be — are very clear (10 = very clearly defined; 0 = not defined at all)."
- Q11. "The technical aspects — exactly how the technical problems will be solved — are very clear (10 = very clear; 0 = not clear; not known)."

**Newness to the Company (Q12–15)**
- Q12. "The potential customers for this product are totally new to our company (10 = totally new; 0 = our existing customers)."
- Q13. "The product class or type of product itself is totally new to our company (10 = totally new; 0 = existing product class for us)."
- Q14. "We have never made or sold products to satisfy this type of customer need or use before (10 = never; 0 = have done so, or are doing so now)."
- Q15. "The competitors we face in the market are totally new to our company (10 = totally new to us; 0 = competitors we have faced before)."

**The Final Product (Q16–22)**
- Q16. "Compared to competitive products (or whatever the customer is now using), our product will offer a number of unique features, attributes or benefits to the customer (10 = many positive & unique features & benefits; 5 = same; 0 = fewer)."
- Q17. "Our product will be clearly superior to competing products in terms of meeting customer needs (10 = clearly superior; 5 = equal to; 0 = inferior to competitors)."
- Q18. "Our product will permit the customer to reduce his/her costs, when compared to what he/she is now using (10 = major reduction; 5 = same; 0 = higher costs)."
- Q19. "Our product will permit the customer to do a job or do something that he/she cannot do with what is now available on the market (10 = clearly yes; 5 = same; 0 = less so)."
- Q20. "Our product will be of higher quality — however quality is defined in this market — than competing products (10 = much higher quality; 5 = same; 0 = inferior to competitors)."
- Q21. "Our product will be priced considerably higher than competing products (10 = much higher; 5 = same; 0 = much lower)."
- Q22. "We will be first into the market with this type of product (10 = first in; 0 = one after many)."

**Our Market for This Product (Q23–30)**
- Q23. "Potential customers have a great need for this class or type of product (10 = great need; 0 = no need)."
- Q24. "The dollar size of the market (either existing or potential market) for this product is large (10 = very large; 0 = very small)."
- Q25. "The market for this product is growing very quickly (10 = fast growth; 0 = no growth or negative growth)."
- Q26. "The market is characterized by intense price competition (10 = intense price competition; 0 = no price competition)."
- Q27. "There are many competitors in this market (10 = many; 0 = none)."
- Q28. "There is a strong dominant competitor — with a large market share — in this market (10 = dominant competitor; 0 = no dominant competitors)."
- Q29. "Potential customers are very satisfied with the products (competitors' products) they are currently using (10 = very satisfied; 0 = very dissatisfied)."
- Q30. "Users' needs change quickly in this market — a dynamic market situation (10 = change very quickly; 0 = stable needs, no change)."

Note the 30 questions are a subset/rewording of the 48 research items (§2.1) — e.g. the 8 resource items survive intact; newness drops from 8 items to 4; the market section drops homogeneity, loyalty, competitor-introduction frequency, potential-demand-only, and government-legislation items; "defensive introduction," "big ticket," complexity, and investment-magnitude items are gone.

### 3.2 The 9 factors and the refined equation (1992, Table 1, p.117)

| # | Factor (description as printed) | Regression coefficient |
|---|---|---|
| 1 | Product superiority/quality — "the competitive advantage the product has by virtue of features, benefits, quality, uniqueness, etc." | **1.48** |
| 2 | Economic advantage to the user — "the product's value for money for the customer" | **0.86** |
| 3 | Overall company/project fit — "the product's synergy with the company — marketing, managerial, business fit" | **1.19** |
| 4 | Technological compatibility — "the technological synergy with the company — R&D, engineering, production fit" | **0.23** |
| 5 | Familiarity to the company — "how familiar or 'close to home' the project is to the company (as opposed to new or 'step out')" | **0.49** |
| 6 | Market need, growth and size — "the magnitude of the market opportunity" | **0.70** |
| 7 | Competitive situation — "how easy the market is to penetrate from a competitive standpoint (as opposed to a tough and competitive market)" | **0.25** |
| 8 | Defined opportunity — "whether the product has a well defined category and established market (as opposed to a true innovation and new category of products)" | **0.30** |
| 9 | Project definition — "how well defined the product and project are" | **0.23** |
| | Constant | **0.33** |

Method note printed under Table 1: factors via principal component analysis, varimax rotation, eigenvalues > 1.0, SPSS; relationship via stepwise multiple regression of factor scores (equation significant at 0.001, factors at 0.05). Scoring a new case: "variables are first standardized and then reduced to the nine factors via the 30 × 9 factor score coefficient matrix (**not shown here**)… The regression coefficients (above) are then multiplied by factor scores and summed to yield a product score and probability of success." — the matrix is the one unpublished component of the refined model.

1992 session procedure (pp.116–117): evaluators (ideal 6–8; the project team plus knowledgeable outsiders) answer independently → computer analysis + hard-copy output → facilitated meeting on disagreements and low-confidence items → team **re-answers** the questionnaire and the model is re-run immediately → final review of output. Probability output is a "likelihood of success (a success probability)."

### 3.3 Worked example #2 — the "Ceram" case, with computer output (1992, pp.122–124)

Ceram: a proposed synthetic latex binder for ceramic powders (first use of a synthetic latex binder for this application; technical advantages over traditional binders but more expensive), from a major multinational producer of synthetic materials (plastics and polymers) that had never sold to the technical ceramics industry. Evaluated pre-Development by 4 evaluators (2 project team, 2 outside experts); results were available "within 15 minutes."

**Figure 3 — factor profile as percentiles vs the NewProd database** (project's percentile on each of the 9 factors): Product Superiority/Quality **79%** · Economic Advantage to User **46%** · Overall Company–Project Fit **69%** · Technological Compatibility **43%** · Familiarity to the Firm **40%** · Market Need, Growth & Size **53%** · Competitive Situation **91%** · Defined Opportunity **93%** · Project Definition **26%**.

**Figure 4 — strengths/weaknesses:** Strengths (in order): Product Superiority/Quality; Overall Company–Project Fit; Defined Opportunity; Competitive Situation. Marginal factors (positive→negative): Market Need, Growth and Size; Technological Compatibility; Economic Advantage to User; Familiarity to the Firm; Project Definition. "Ceram has no major weaknesses… The worst is the lack of definition of the project."

**Figure 5 — product scores and success probabilities (actual computer output, reproduced in the paper):**

| Evaluator | Score | Probability of success |
|---|---|---|
| M. Barker | 1.91 | 76% |
| E. Davis | 2.80 | 85% |
| K. Hamilton | 4.05 | 93% |
| M. Harris | −0.83 | 38% |
| Mean Wt'd Evaluator | **2.53** | **83%** |

Output banner, verbatim: "The product CERAM is expected to be a success with a likelihood of 83 per cent."

**Figure 6 — sensitivity analysis** (probability if the factor's pessimistic "minus" vs optimistic "plus" view holds): Product Superiority/Quality 74%→89% · Economic Advtg to User 81%→84% · Overall Company–Project Fit 76%→88% · Technological Compatibility 81%→84% · Familiarity to the Firm 82%→83% · Market Need, Growth & Size 75%→88% · Competitive Situation 81%→84% · Defined Opportunity 80%→84% · Project Definition 80%→84%. Wide-band factors (superiority, fit, market need) were flagged as the "critical areas of ignorance" to check.

**Figure 7 — "super-factors":** the 9 factors are also combined into three composites — **Market Attractiveness, Synergy, Differential Advantage** — plotted as four-quadrant diagrams (Market Attractiveness vs Synergy; Market Attractiveness vs Differential Advantage), one point per evaluator plus the mean weighted evaluator. (Combination weights not printed.)

**Decision:** GO to the next phase (not yet full development), with three actions commissioned from the evaluation: (1) a user "needs and wants" study; (2) a thorough market study + competitive assessment; (3) a technical appraisal incl. literature search and preliminary lab work.

The paper notes (p.122) that the first seven NewProd output pages (Figures 3–7 are the later ones) "simply summarize the input data: tables and bar charts showing the input ratings and confidences for each evaluator and the 'mean weighted evaluator,' as well as standard deviations, areas of disagreement, etc." — i.e. the software's output set = input summaries → factor percentile profile → impacts → scores/probabilities → sensitivity → super-factor quadrants.

### 3.4 Ceram probabilities vs the recovered t-conversion

Applying §2.6 (t = PS/2.73, df 186) to the Ceram scores gives 75.75 / 84.68 / 93.02 / 38.07 / 82.24% vs the printed 76 / 85 / 93 / 38 / 83% — exact on four, 0.76 pt low on the mean evaluator (82.24% computed vs 83% printed; rounds to 82, not 83). A divisor scan shows any divisor in **[2.664, 2.700]** reproduces all five printed whole percents; 2.73 is outside that interval, so exact reproduction of the mean evaluator is not claimed. The conversion itself is published only in Cooper 1981 (fn 9); applying the 1981 divisor to the 1992 model is **our inference** — the 1992 paper prints no SE and no conversion, and the refined model's own standard error is not published. Treat as strong evidence, not proof, for the 1992 model.

### 3.5 Validations reported in the 1992 paper (pp.118–120)

1. **New-data validation, 179 cases** (Table 2, p.119; data "not used to develop and calibrate the original model"): Actual success 114 → 77 predicted success, 37 predicted failure. Actual failure 65 → 11 predicted success, 54 predicted failure. Overall **73.2%** correctly classified; of predicted successes **87.5%** actually succeeded; of predicted failures 59.3% actually failed. "NewProd appears to be more successful at predicting successes and less so at predicting failures" (on new data — the reverse of the original-sample pattern).
2. **Dutch test** (Bronnenberg & van Engelen 1988): 84% on 19 cases — see §4.
3. **Danish test:** 26 new cases collected by the Danish Technological Institute with a 48-variable questionnaire (including the 30 NewProd variables); "20 cases or 77% were correctly classified" (text, p.119). ⚠️ Figure 2's caption (p.120) says "73% correctly predicted" for the same Danish data — an unresolved internal inconsistency in the paper. These cases were used to create **DanProd**, the Scandinavian version.
4. **P&G in-company validation:** 60 projects assessed with P&G's modified NewProd, outcomes judged by P&G Finance on a financial scale (source: P&G internal document, Dec 1989, cited with permission). Of predicted successes: **80%** succeeded in test market, **60%** were financial successes when expanded nationally. Of predicted failures: 25% succeeded in test market, only **5%** were financially successful nationally. P&G Market Research Dept. conclusion: "NewProd appears to have provided an accurate assessment of about 80% of the initiatives."
5. Summary claim (p.120): "predictive abilities in the 73–84% range."

### 3.6 Commercialization facts (1992, p.115 + footnotes)

- Early 1980s: "a crude and generic version of NewProd was available for general use on a PC"; software later "enhanced to provide varied tabular and graphics output."
- Firm-specific versions were developed for **Exxon Chemicals** and **Procter & Gamble**, both of which supplied case histories and support.
- Distribution (footnote 3, p.115): US — the **Adept Group** (Huntington, CT) for most industries; **Temple Barker & Sloane** (Lexington, MA) for electronics and telecommunications; UK — **Alec Pettit New Product Consultancy** (Rickmansworth); Scandinavia — as **"DanProd"** from the Danish Technological Institute, Copenhagen.
- "NewProd is now distributed in a number of countries, and it sees application in almost 100 firms worldwide."
- Modern descendant: **NewProd™ 3000**, sold by Axiom (Axiom Marketing) — https://axiomcom.com/axiom-toolbox/effective-prediction/ (fetched 2026-12-15): "an interactive screening model based on the extensive NewProd research by Dr. Robert G. Cooper… predicts the likelihood of commercial success… assessing projects on nine critical success factors… according to independent studies, achieves an accuracy of 85%." Offered in multiple-industry and industry-specific versions, tailorable per company. (The nine factors confirm it is the 1992 refined model.)
- Historical Stage-Gate Inc. product page exists in the Wayback Machine — http://web.archive.org/web/20020325071907/http://stage-gate.com:80/newprodnew/newprod4.htm (snapshot 2002-03-25; located via the Wayback availability API 2026-12-15, but the fetch itself was refused with HTTP 403 through this agent's route, so its content is unverified here).

---

## 4. Independent test data — Bronnenberg & van Engelen (1988), "A Dutch test with the NewProd-Model," R&D Management 18(4):321–332

Local file: `bronnenberg-vanengelen-1988-dutch-test.pdf` (University of Twente repository, legal open copy). DOI 10.1111/j.1467-9310.1988.tb00607.x. Their Table 1 reprints the 1981 equation (§2.4) and confirms the mechanics: "The predicted degree of success and failure, which is called the 'Product Score', is calculated by summarizing the elements of the regression equation… and a constant of 0.328" (p.322).

Dutch test design: 9 corporations, 28 projects (9 successes, 10 failures, 9 not-yet-launched); 19 a-posteriori cases analyzed; industry mix of the 9 reporting firms: chemical (industrial) 3, chemical (consumer) 1, electronics 1, machinery/construction 2, fabrics 1, dairy-foods 1. Scores computed with the Canadian CIIM software (§2.8).

**Table 4 (p.326) — actual vs predicted product scores, 19 cases:**

Successes (Project ID, Predicted, Actual, Error): #01 1.2 / 2.8 / −1.6 · #04 0.1 / 3.7 / −3.6 · #08 2.6 / 4.0 / −1.4 · #12 2.1 / 2.4 / −0.3 · #15 2.5 / 3.0 / −0.5 · #16 2.2 / 3.1 / −0.9 · #20 0.9 / 3.5 / −2.6 · #23 0.8 / 3.6 / −2.8 · #27 1.5 / 2.6 / −1.1. **Mean error = −1.64** (successes under-predicted).
Failures (Predicted / Actual / Error): −0.8/−3.2/2.4 · −1.0/−3.3/2.3 · −0.8/−3.0/2.2 · −0.7/−4.5/3.8 · 1.4/−2.5/3.9 · −0.3/−1.7/1.4 · 0.3/−1.7/2.0 · 1.8/−0.5/2.3 · −2.5/−3.3/0.8 · −2.0/−2.8/0.8. **Mean error = +2.19** (failures over-predicted). **Table 4 prints project IDs for all 19 cases, including the failures (#03, #05, #07, #11, #14, #17, #21, #22, #25, #26)** — an earlier note in this file saying failure IDs were not printed came from the OCR text layer dropping that column and is corrected. The table contains predicted and actual product scores only — no factor inputs — so it can fixture classification-by-sign (16/19) and calibration/shrinkage (mean errors −1.64/+2.19; predicted = 0.59 × actual + 0.74), but never factor-score computation.

Classification: **16/19 correct (84%)**; the 3 errors are all failures predicted as successes; no success was predicted a failure. Best-fit line through the Dutch points: **predicted PS = 0.59 × actual PS + 0.74** — a "flat prediction" (regression toward the mean), significant at 90% (successes) / 95% (failures) in their t-tests using s = 2.73. Mean Dutch successful project's product score = **1.54** (their Figure 2 profile analysis); in the Dutch data the "Overall Resource Compatibility" and "Product Customness" profile elements were positive for failures too, i.e. they lost discriminating power — their explanation for the failure-side errors.

**The Threshold-Check (their addition, pp.329–331):** because the regression lets factors compensate for each other, add per-dimension veto thresholds: estimate, for each of the 8 profile elements (coefficient × factor score), the value below which no actual success occurs; a predicted success failing any threshold is reclassified as a predicted failure. Worked example (their Figure 4): a project with PS = **0.78** is rejected under the check because of "the very poor market-dimension and… the bad fit between the technical resources of the corporation and the technical needs of the project." Result on the Dutch set (their Table 6): predicted success 10 (9 actual success, 1 actual failure); predicted failure 9 (0 actual success, 9 actual failure) → **18/19 = 95%**, with the authors' own caveat that this is likely an overestimate (thresholds fitted on the same small sample; the check can only reclassify predicted successes). Numeric threshold values are shown only graphically in Figure 4 (axis −1.5…+1.5) and are not tabulated — not recoverable as numbers.

---

## 5. Descendants and secondary treatments

- **WIAT (Wageningen Innovation Assessment Tool)** — paper in `wiat-paper.pdf` (Wageningen; design "related to the NewProd model (Cooper, 1992)" via Hollander's Genesis, 2002). Its NewProd summary (p.216 of the proceedings text): "The 48 variables were combined into eight factors: 1) product superiority and uniqueness, 2) project company resource capability, 3) market need, growth and size, 4) economic advantage of the product, 5) newness to the firm, 6) technological resource compatibility, 7) market competitiveness and 8) product customization or specialization. These factors were used to predict the probability that the new product will be profitable." WIAT itself uses 53 statements across company/team/product/market dimensions — a structural descendant, not a NewProd implementation.
- **Bloemendal (2010), "The NewProd system revisited,"** Utrecht University, Course Method Engineering. A method-engineering adaptation study; useful as evidence of academic reuse. ⚠️ **Its Table 1 corrupts the equation**: coefficients are shifted one row (it prints Economic advantage 1.138, Overall fit 0.801, Technological compatibility 0.722, Market need 0.342, Market competitiveness **+0.301**). Do not cite Bloemendal for coefficients — use §2.4. (A live warning that secondary sources mis-transcribe this table.)
- **Cooper (2025), "Using AI to Predict New Product Success"** (in the bobcooper.ca corpus as `PredictingNewProductSuccessJune2025.pdf`): mentions NewProd only as the empirically validated ancestor of PRISM ("a few predictive models, such as NewProd, have been developed from a statistical analysis of a large sample of product successes and failures") and cites NewProd 3000 (Axiom 2025) as aligning with PRISM's factors. No new NewProd data. The PRISM-alignment text quoted there attributes to NewProd: product superiority "5× higher success rates," synergy "30–40 percent of variance" — these are the AI paper's characterizations, not NewProd statistics; do not import them into a rebuild.

## 6. Negative results (checked, nothing to extract)

- **PDMA Handbook of Innovation and New Product Development (Wiley 2023)** — full-text search of a copy: exactly **2** occurrences of "NewProd," both historical: Ch. 1 (p.5 of the PDF text): "They began with Project SAPPHO in the early 1970s, followed by the NewProd series of studies, the Stanford Innovation Project…" No model, items, or tables. (The handbook's success-driver tables cite Cooper & Kleinschmidt 2021, a different, later study.)
- **Cooper, Winning at New Products (2004 ed.)** — full text searched: 2 mentions of "NewProd," both referring to the research series in passing. The book does **not** reprint the questionnaire, factors, or equation.
- **bobcooper.ca corpus** (116 PDFs): NewProd mentions are historical/lineage references (heaviest in the collected-articles compilation); the ECV 2023 paper's §5.2 covers probability estimation by Delphi and the Pc/Pt tables, not NewProd. No additional artefacts.

## 7. (Removed on ingest: it described private spreadsheets.)

## 8. What is still missing (the complete residue list)

1. Factor-score coefficient matrices: 48 items → 13 factors (1981) and 30 items → 9 factors (1992, explicitly "not shown here"). Rebuild path: use the published loadings (§2.3) as weights, or re-run PCA on own data per Cooper's build-your-own recipe (§2.8).
2. Raw case-level data (195 original cases; 179 validation cases; P&G's 60; Danish 26) — never published.
3. The full 80-item research questionnaire (only the 48 screening items were published; the other 32 covered e.g. quality-of-execution of NPD activities — cf. 1992 p.116's five characteristic classes).
4. Numeric Threshold-Check thresholds (graphical only, Bronnenberg Fig. 4).
5. The 1992 super-factor combination weights (Market Attractiveness / Synergy / Differential Advantage) and the database percentile norms behind Ceram's Figure 3.
6. ~~The 0.722 vs 0.772 economic-factor coefficient discrepancy~~ — **resolved 2026-12-15:** 0.722 (1985) is a misprint of 0.772 (1981; Bronnenberg & van Engelen 1988 reprint identical, F = 10.2). See §2.4/§2.5.

## 9. Source inventory

Removed on ingest: the local files are the owner's copies and are not in this repository. Open sources: Bronnenberg & van Engelen (1988), University of Twente repository; the WIAT design paper, EOQ conference proceedings; the Axiom NewProd 3000 product page, fetched 2026-12-15.
