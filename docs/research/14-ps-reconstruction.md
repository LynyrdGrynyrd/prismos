# PRISM Ps Reconstruction

## Purpose

This note documents the current best reconstruction of Robert Cooper's undisclosed PRISM score-to-probability conversion.

Cooper publishes:

- the seven PRISM criteria
- the criterion and sub-criterion weights
- several example total scores with corresponding probability outputs

He does **not** publish the actual formula that converts a weighted PRISM total score into `Ps` (probability of success).

This report answers five questions:

1. What is the best closed-form equation we can reconstruct from the published examples?
2. What data and method were used?
3. How well does that equation reproduce the published outputs?
4. How does it compare to the old equation currently in runtime code?
5. How does it compare to the lookup-table approach already recommended in the spec?

## Executive Summary

Best current closed-form reconstruction:

```text
Ps (%) = 1.2255 * PRISM_total_score - 22.56
```

Recommended implementation guidance:

- If the app needs a **single transparent equation**, use the reconstructed linear model above.
- If the app needs the **most faithful observable behavior** to Cooper's published examples, the lookup table with linear interpolation remains the best default.

Reason:

- The reconstructed linear equation fits the published examples very well.
- The lookup table fits even better, but that is expected because it is built directly from observed anchors and is not a single closed-form formula.

## Current State In This Codebase

The runtime app currently uses the older linear equation:

```text
Ps (%) = 1.29 * score - 27.61
```

Runtime references:

- [src/utils.ts](C:\Users\jswanson\dyad-apps\AI-PRISM\src\utils.ts#L4)
- [src/components/MethodologyTab.tsx](C:\Users\jswanson\dyad-apps\AI-PRISM\src\components\MethodologyTab.tsx#L58)

The newer spec already moved away from that old equation and now recommends:

- lookup table as default
- linear fallback `Ps = 1.223 * score - 22.35`

Spec reference:

- [docs/plans/spec.md](C:\Users\jswanson\dyad-apps\AI-PRISM\docs\plans\spec.md#L271)

The reconstructed equation in this report is effectively a confirmation of that newer spec direction.

## Data Used

### Primary Fitting Dataset

The fitting dataset used here comes from directly observable score/probability pairs in Cooper's published figures that show both:

- total weighted PRISM score
- published probability of success

Primary source figures:

- `Cooper-2024-AIPRISM.pdf`, Figure 1
- `Cooper-2025-Predicting-New-Product-Success.pdf`, Figure 2

Direct rows used for fitting:

| Source | Row | Score | Published Ps |
| --- | --- | ---: | ---: |
| 2024 AIPRISM | TAM | 81.0 | 76.0 |
| 2024 AIPRISM | ROB | 71.0 | 65.0 |
| 2024 AIPRISM | LEC | 68.0 | 60.0 |
| 2024 AIPRISM | RW | 72.0 | 66.0 |
| 2024 AIPRISM | AMB | 72.0 | 66.0 |
| 2024 AIPRISM | EJJ | 92.0 | 90.0 |
| 2024 AIPRISM | AI-PRISM | 78.8 | 74.0 |
| 2025 RTM | TAM | 85.0 | 82.0 |
| 2025 RTM | ROB | 71.0 | 65.0 |
| 2025 RTM | LEC | 68.0 | 60.0 |
| 2025 RTM | RW | 72.0 | 66.0 |

Count:

- 11 direct observations

Important caveat:

- Some rows are duplicates across the 2024 and 2025 papers.
- This is therefore a small calibration set, not a large independent validation dataset.

### Why Aggregate Rows Were Excluded From Fitting

Published aggregate rows were **not** used for direct fitting:

- 2024 manager average: score `76.0`, Ps `70.6`
- 2025 evaluator average: score `74.0`, Ps `68.0`

Reason:

- These appear to be averages of evaluator probabilities, not fresh formula outputs recomputed from the aggregated score.
- They are still useful as consistency checks, but they should not be treated as independent training points for the hidden conversion function.

Consistency check:

| Group | Mean of direct row Ps | Published aggregate Ps |
| --- | ---: | ---: |
| 2024 AIPRISM | 71.0 | 70.6 |
| 2025 RTM | 68.25 | 68.0 |

That small gap supports the interpretation that the aggregate row is a published average, not an independent formula evaluation.

## Method

### Step 1: Extract published score/probability pairs

The published PDFs were converted to text and page images. The score/probability pairs were then transcribed from the figure tables.

Supporting analysis artifacts live outside this repo here:

- [reverse_engineer_prism.py](C:\Users\jswanson\Desktop\Keep\Ebooks\BobCooper\08-AI-in-NPD\_analysis\reverse_engineer_prism.py)
- [prism_published_examples.csv](C:\Users\jswanson\Desktop\Keep\Ebooks\BobCooper\08-AI-in-NPD\_analysis\prism_published_examples.csv)
- [model_report.md](C:\Users\jswanson\Desktop\Keep\Ebooks\BobCooper\08-AI-in-NPD\_analysis\model_report.md)

### Step 2: Fit candidate model families

The following candidate mappings were fit to the direct observations:

- linear
- quadratic
- anchored linear
- anchored power
- logistic

### Step 3: Compare models by fit and generalization

Evaluation used:

- RMSE
- MAE
- max absolute error
- `R^2`
- leave-one-out cross-validation RMSE

The leave-one-out result matters because the dataset is small.

## Best Reconstructed Closed-Form Equation

Best-fit linear model:

```text
Ps (%) = 1.2255178331 * score - 22.5600196102
```

Practical rounded version:

```text
Ps (%) ~= 1.226 * score - 22.56
```

Human-friendly version:

```text
Ps (%) ~= 1.22 * score - 22.2
```

Implementation note:

- Clamp to `0..100` after evaluation.

## Validation Against Published Data

### Best Reconstructed Linear Equation

Performance on the 11 direct published observations:

| Metric | Value |
| --- | ---: |
| RMSE | 0.505 |
| MAE | 0.447 |
| Max absolute error | 0.775 |
| `R^2` | 0.9969 |
| Leave-one-out RMSE | 0.612 |
| Leave-one-out max absolute error | 0.953 |

Interpretation:

- On the published examples, the reconstructed line reproduces Cooper's outputs to within about `+/- 1` percentage point.
- That is strong enough to treat it as a credible approximation in the observed score range.

### Point-by-Point Residuals

| Source | Row | Score | Published Ps | Reconstructed Ps | Residual |
| --- | --- | ---: | ---: | ---: | ---: |
| 2024 AIPRISM | TAM | 81.0 | 76.0 | 76.71 | +0.71 |
| 2024 AIPRISM | ROB | 71.0 | 65.0 | 64.45 | -0.55 |
| 2024 AIPRISM | LEC | 68.0 | 60.0 | 60.78 | +0.78 |
| 2024 AIPRISM | RW | 72.0 | 66.0 | 65.68 | -0.32 |
| 2024 AIPRISM | AMB | 72.0 | 66.0 | 65.68 | -0.32 |
| 2024 AIPRISM | EJJ | 92.0 | 90.0 | 90.19 | +0.19 |
| 2024 AIPRISM | AI-PRISM | 78.8 | 74.0 | 74.01 | +0.01 |
| 2025 RTM | TAM | 85.0 | 82.0 | 81.61 | -0.39 |
| 2025 RTM | ROB | 71.0 | 65.0 | 64.45 | -0.55 |
| 2025 RTM | LEC | 68.0 | 60.0 | 60.78 | +0.78 |
| 2025 RTM | RW | 72.0 | 66.0 | 65.68 | -0.32 |

## Comparison To The Old Runtime Equation

Current runtime equation:

```text
Ps (%) = 1.29 * score - 27.61
```

Fit on the same 11 direct observations:

| Model | RMSE | MAE | Max abs error | `R^2` |
| --- | ---: | ---: | ---: | ---: |
| Reconstructed linear | 0.505 | 0.447 | 0.775 | 0.9969 |
| Old runtime linear | 0.715 | 0.589 | 1.070 | 0.9937 |

Conclusion:

- The old runtime equation is not terrible inside the observed range.
- But the reconstructed linear equation is measurably better on every reported metric.

### Behavior Difference By Score

Compared to the old runtime equation, the reconstructed line is:

- a little higher at lower scores
- very close in the middle
- a little lower at the high end

Reference values:

| Score | Reconstructed linear | Old runtime linear | Difference |
| --- | ---: | ---: | ---: |
| 50 | 38.72 | 36.89 | +1.83 |
| 60 | 50.97 | 49.79 | +1.18 |
| 68 | 60.78 | 60.11 | +0.67 |
| 72 | 65.68 | 65.27 | +0.41 |
| 74 | 68.13 | 67.85 | +0.28 |
| 78.8 | 74.01 | 74.04 | -0.03 |
| 81 | 76.71 | 76.88 | -0.17 |
| 85 | 81.61 | 82.04 | -0.43 |
| 90 | 87.74 | 88.49 | -0.75 |
| 92 | 90.19 | 91.07 | -0.88 |

Approximate crossover:

- around score `78.3`

## Comparison To The Lookup Table

The spec's lookup model uses observed anchors plus extrapolated endpoints and linearly interpolates between them.

Spec lookup anchors:

```typescript
[
  { score: 0, ps: 5 },
  { score: 50, ps: 35 },
  { score: 68, ps: 60 },
  { score: 72, ps: 66 },
  { score: 74, ps: 68 },
  { score: 76, ps: 70.6 },
  { score: 78.8, ps: 74 },
  { score: 81, ps: 76 },
  { score: 85, ps: 82 },
  { score: 92, ps: 90 },
  { score: 100, ps: 95 }
]
```

### Fit On The Same Direct Observations

| Model | RMSE | MAE | Max abs error | `R^2` |
| --- | ---: | ---: | ---: | ---: |
| Lookup interpolation | 0.213 | 0.091 | 0.500 | 0.9994 |
| Reconstructed linear | 0.505 | 0.447 | 0.775 | 0.9969 |
| Old runtime linear | 0.715 | 0.589 | 1.070 | 0.9937 |

Why the lookup table wins:

- It is built directly from the observed anchors.
- Several of the observed points are exact lookup knots.
- It is a piecewise interpolation, not a single global equation.

This is not a fair "formula versus formula" contest. It is more accurate on observed points because it is intentionally anchored to them.

### Behavioral Comparison At Reference Scores

| Score | Reconstructed linear | Lookup interpolation | Difference |
| --- | ---: | ---: | ---: |
| 40 | 26.46 | 29.00 | -2.54 |
| 50 | 38.72 | 35.00 | +3.72 |
| 60 | 50.97 | 48.89 | +2.08 |
| 68 | 60.78 | 60.00 | +0.78 |
| 72 | 65.68 | 66.00 | -0.32 |
| 74 | 68.13 | 68.00 | +0.13 |
| 78.8 | 74.01 | 74.00 | +0.01 |
| 81 | 76.71 | 76.00 | +0.71 |
| 85 | 81.61 | 82.00 | -0.39 |
| 90 | 87.74 | 87.71 | +0.03 |
| 92 | 90.19 | 90.00 | +0.19 |
| 100 | 99.99 | 95.00 | +4.99 |

Interpretation:

- In the observed middle range, the reconstructed line and the lookup table are very close.
- The main differences appear in extrapolation, especially at the extremes.
- The lookup table is more conservative near 100 because its ceiling anchor is `95`, not `100`.

## Comparison To The Updated Spec Linear Fallback

The spec currently lists:

```text
Ps (%) = 1.223 * score - 22.35
```

That is extremely close to the reconstructed best fit in this report.

Fit comparison:

| Model | RMSE | MAE | Max abs error | `R^2` |
| --- | ---: | ---: | ---: | ---: |
| Reconstructed linear | 0.505 | 0.447 | 0.775 | 0.9969 |
| Spec updated linear | 0.506 | 0.440 | 0.814 | 0.9969 |

Conclusion:

- The updated spec linear fallback is already essentially correct.
- The runtime code is what is out of date.

## Why Linear Currently Looks Better Than Logistic

The fitted logistic model underperformed on the observed examples.

Reason:

- The available published points from about `68` to `92` lie almost on a straight line.
- There is not enough disclosed low-score or very-high-score data to justify a curved global model from evidence alone.

This does **not** prove the hidden Cooper algorithm is linear.

It only means:

- the observable region behaves linearly enough that linear is the best closed-form approximation right now

## Known Limitations

### 1. Small and partially duplicated dataset

- only 11 direct fitting observations were used here
- several values are repeated across papers

### 2. Lookup table includes broader research anchors

The research doc already contains additional non-figure anchors such as:

- Robo-Crop AI run values
- kHUB sample value

Those are useful and should remain in the lookup configuration, but this report focused the closed-form regression on the directly transcribed published figure values first.

### 3. Aggregate rows are ambiguous

Aggregate rows likely represent averages of evaluator outputs rather than fresh formula evaluations.

### 4. Weight publication inconsistency

There is at least one likely typo in the published materials:

- 2024 appendix image shows environmental subweights `5.0` and `5.0`
- 2025 text table shows `0.5` and `0.5`

The 2025 values cannot be correct if subweights must sum to `10`, so the most likely interpretation is a publication typo, not a model change.

## Recommendation

### If the app wants the best single equation

Use:

```text
Ps (%) = clamp(0, 100, 1.2255 * score - 22.56)
```

### If the app wants the most honest default behavior

Keep:

- lookup table with interpolation as default

Reason:

- it directly reflects observed published anchors
- it avoids overstating certainty about a hidden undisclosed formula
- it matches the direction already taken in the spec and domain review

### Practical product recommendation

Best product stance:

1. Lookup table default
2. Reconstructed linear equation as fallback and as the displayed "formula" option
3. Explicit UI disclosure that the exact Cooper conversion algorithm was not published

Suggested disclosure text:

```text
Estimated Ps - conversion algorithm approximated from published validation data (Cooper, 2025). The exact algorithm was not disclosed in the source paper.
```

## Bottom Line

The current runtime equation is outdated.

The best current closed-form reconstruction is:

```text
Ps (%) = 1.2255 * score - 22.56
```

But the lookup table remains the best default implementation because it is more faithful to the limited published calibration data and makes fewer unsupported extrapolation claims.

---

## Related Reports

- [PRISM Scoring Model](01-prism-scoring-model.md) — full PRISM criteria, weights, and the observed calibration data points used for Ps reconstruction
- [Cooper Publications 2024-2026](19-cooper-publications-2024-2026.md) — confirms no new Ps calibration data and no algorithm disclosure in 2024-2026 publications
- [ECV Financial Models](02-ecv-financial-models.md) — ECV formulas consume Ps as input; accuracy of Ps reconstruction directly affects ECV reliability
- [AI in NPD](05-ai-in-npd.md) — AI-PRISM's Ps mapping and the simplified ECV formula that uses the reconstructed Ps
