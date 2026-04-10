# Data Visualization Best Practices for AI-PRISM

## Summary

Effective data visualization in AI-PRISM requires applying established perceptual science to the specific charts the system will render: PRISM radar charts, ECV/PI ranking bars, portfolio bubble diagrams, and PI trend lines. The primary source for this document is Jonathan Schwabish's *Better Data Visualizations* (2021), which provides five actionable guidelines grounded in cognitive science and perceptual psychology. These guidelines are not aesthetic preferences — they are operationalizations of how human visual cognition works, derived from the Gestalt tradition, perceptual ranking research (Cleveland & McGill 1984; Cairo 2016), and preattentive processing theory.

The central insight from Schwabish is that charts are not self-explanatory. The text integrated into a chart — titles, labels, annotations, and explainers — carries as much communicative weight as the graphical elements themselves. "The annotation layer is the most important thing we do... otherwise it's a case of 'here it is, you go figure it out'" (Amanda Cox, NYT Data Editor, quoted in Schwabish 2021). For AI-PRISM, where gatekeepers must make high-stakes Go/Kill decisions, there is no acceptable ambiguity in chart interpretation.

A second foundational principle is the gray-first system: design all chart elements in neutral gray first, then deliberately add color only where it encodes meaningful information. This forces purposeful use of color and prevents the common failure of "color for decoration," which reduces preattentive guidance and increases cognitive load.

---

## Perceptual Rankings and Chart Type Selection

Visual encodings differ in their accuracy for conveying quantitative information. The perceptual ranking hierarchy (based on Cleveland & McGill 1984, extended by Cairo 2016) runs from most to least accurate:

| Rank | Encoding | Accuracy | Typical Chart Types |
|-|-|-|-|
| 1 | Position along common scale | Highest | Bar chart, dot plot, line chart |
| 2 | Position along identical nonaligned scales | High | Small multiples, faceted charts |
| 3 | Length | Moderate-high | Bar chart, waterfall |
| 4 | Direction/slope | Moderate | Line chart (rate of change) |
| 5 | Angle | Moderate | Pie chart (not recommended) |
| 6 | Parts of a whole (area) | Moderate-low | Treemap, stacked bar |
| 7 | Area (2D) | Low | Bubble chart |
| 8 | Volume (3D) | Very low | 3D charts (avoid entirely) |
| 9 | Shading/saturation | Low | Heatmap, choropleth |
| 10 | Color hue | Lowest for quantity | Categorical color only |

**Practical implications for AI-PRISM:**
- PRISM factor comparisons → use bar chart (position on common scale), not radar/spider (angle). Radar charts are lower accuracy; reserve for a supplemental "shape" view, never as the primary comparison tool.
- PI ranking → horizontal bar chart, sorted by PI descending. Position on a common scale maximizes comparative accuracy.
- Portfolio bubble diagram → bubble charts use area encoding (rank 7). Accept the accuracy limitation; use bubbles for visual exploration of balance, not for precise value reading. Always add exact value labels.
- PI trend over time → line chart (position + direction/slope).

**When to break perceptual rules deliberately:** Schwabish acknowledges that engagement sometimes justifies lower-accuracy encodings. A radar chart for PRISM scores may be more engaging and memorable than a bar chart, even if less precise. Solution: show the bar chart as primary, radar chart as a supplemental view. Annotate both with exact values to recover precision.

---

## Gestalt Principles for Chart Design

Gestalt psychology identifies how humans automatically group visual elements. Six principles are especially relevant to dashboard design:

| Principle | Definition | AI-PRISM Application |
|-|-|-|
| Proximity | Elements close together are perceived as a group | Group related PRISM factors (e.g., strategic factors vs. technical factors) with white space separating groups |
| Similarity | Elements sharing color/shape/size are perceived as a group | Use consistent color coding: green = above threshold, amber = borderline, red = below threshold — applied identically across all charts |
| Enclosure | Bounded objects are perceived as a group | Use light background panels to group the PRISM scorecard vs. the ECV section vs. the portfolio ranking |
| Closure | We mentally complete incomplete shapes | Use dashed reference lines for threshold scores — the eye will complete the line across the chart |
| Continuity | Aligned objects are perceived as a group | Align all axis labels and bar bottoms to a consistent left margin |
| Connection | Connected objects are perceived as members of the same group | In PI trend chart, connect data points with a line to show continuity over time; use dots without lines to show independent data points |

**Preattentive attributes:** Visual properties detected before conscious attention (< 250ms). These are the tools for directing a gatekeeper's eye to what matters:
- **Color** (saturation/hue): Single most powerful preattentive cue. Use color to highlight the project score vs. threshold, not for decoration.
- **Size**: Larger elements draw the eye first. Make the overall PRISM score the largest number on the scorecard view.
- **Enclosure**: A border or shaded box around a critical value immediately draws attention.
- **Position**: Values that break from an expected alignment pattern (outliers) are preattentively salient.

Full set of preattentive attributes (Schwabish 2021): shape, enclosure, line width, saturation, color hue, size, markings, orientation, position, 3D depth, length, curvature, density, closure, sharpness.

---

## Five Guidelines for Better Data Visualizations (Schwabish 2021)

### Guideline 1: Show the Data

Show the data values that matter to your argument. This does not mean showing all data — it means ensuring the key values are visible and prominent.

**In practice:**
- Do not hide exact PRISM factor scores behind hover tooltips. Display them directly on the bars.
- In the bubble chart, label each bubble with the project name and PI value — do not force users to hover.
- In the PI trend chart, label the current PI value at the right end of the line.
- The "show all data" failure mode is equally dangerous: a 50-series line chart where every series is a different color is unreadable. Select 3–5 series of interest; show the rest in gray (see Guideline 5).

**Anscombe's Quartet lesson:** Four datasets with identical summary statistics (same mean, variance, correlation, regression line) look completely different when visualized. Always show the actual distribution, not just summary numbers. For PRISM scores, show all 10 individual run values (as a dot plot or jittered points) alongside the mean — the distribution may reveal bimodality or outliers that the mean obscures.

### Guideline 2: Reduce the Clutter

Remove any visual element that does not encode data or guide interpretation.

**Elements to remove almost always:**
- Heavy gridlines → replace with light gray hairlines or remove entirely
- Background fills → white or very light gray background only
- Unnecessary tick marks on axes → remove most; keep only major gridlines
- Textured or gradient fills → use flat, solid colors only
- 3D effects → never (they distort data and add cognitive load; the 3D bar example in Schwabish shows bars that don't touch their own gridlines due to perspective distortion)
- Redundant decimal places → round to meaningful precision (ECV to nearest $10K; PRISM scores to 1 decimal)
- Data markers on line charts (squares, triangles) → use only if the markers help distinguish overlapping lines

**AI-PRISM specific:**
- The PRISM radar chart can become very cluttered at 7 factors with 10-run error ranges. Consider two variants: a clean "summary" radar (mean only, colored fill) and a detailed "analysis" view (bar chart with error bars). Default to the summary view; provide a toggle.
- The portfolio bubble chart should have no background fill, minimal gridlines (2-3 light gray horizontal and vertical reference lines only), and direct bubble labels rather than a separate legend.

### Guideline 3: Integrate the Graphics and Text

Treat text as a visual element, not an afterthought. Three integration techniques:

**1. Remove legends — label data directly**
Default charting software creates disconnected legends. Direct labeling is almost always better:
- Line chart with 3–6 series: label each line at the right end, in the same color as the line
- Bar chart: if there are only 2 series, put the series name inside the bar or adjacent to it
- Bubble chart: label each bubble directly (project name + key value)

When legends are unavoidable (>6 series, bars that are too thin to label): keep the legend order consistent with the data order in the chart.

**2. Write active titles (newspaper headline style)**
Passive title: "PRISM Scores for Q3 Project Portfolio" — describes the data without communicating the finding.
Active title: "Robo-Picker Leads the Portfolio; Three Projects Below the Kill Threshold" — tells the gatekeeper what to notice.

Active titles are not biased — they reflect what the data actually shows. Per Schwabish: "Integrating your graphs as part of your argument creates a more cohesive approach to making your argument and telling your story."

For AI-PRISM: Generate the chart title dynamically based on the data. If the highest-scoring project is >75 and the lowest is <45, generate a headline that captures that spread. If all projects cluster in 55–70, generate a headline noting the moderate-risk concentration.

**3. Add explainers (annotations)**
Annotate key points directly on the chart:
- In a PI trend chart, annotate the point where PI begins to decline with "Customer feedback negative (Month 7)"
- In a PRISM radar, annotate the lowest-scoring factor with a brief note on what's driving the low score
- In a portfolio bubble, annotate the upper-right quadrant with "Stars: Fund fully" and lower-left with "Re-evaluate"

### Guideline 4: Avoid the Spaghetti Chart

A spaghetti chart is any chart with so many overlapping elements that no individual element is readable. Common forms: line charts with >6 colored series, scatter plots with 50+ unlabeled points, portfolio bubble charts with 20+ overlapping bubbles.

**Solutions:**

**Small multiples (grid/panel/facet charts):** Break one complex chart into many smaller charts using the same scale, axes, and scope. Each panel shows one series or category. Readers learn to read one panel and can then scan all panels.
- Portfolio by bucket type: 4–6 small bubble charts, one per bucket, instead of one chart with all projects color-coded by bucket
- PRISM factor trends across 5 projects: 5 small bar charts, one per project, sorted identically

Small multiple rules: (1) arrange in logical order (not alphabetical unless the order is meaningful); (2) same layout, scale, font, and color across all panels; (3) keep individual panels simple enough to be scanned quickly, not studied.

**Gray strategy for multi-series charts:** Highlight only the series of interest in color. Gray out all other series. The spaghetti example from Schwabish: 50-country line chart is unreadable with each country colored; readable when 5 countries are highlighted in distinct colors and the other 45 are gray.

For AI-PRISM portfolio views: display the selected/active project in full color; gray out all other projects in the background. Clicking a different project brings it to the foreground.

### Guideline 5: Start with Gray

The gray-first design system: start with all data elements in neutral gray (#808080 or similar). Then deliberately add color only where it serves a specific purpose.

**Four purposes of color in AI-PRISM:**
1. **Encode categorical distinction:** Green/amber/red for above-threshold/borderline/below-threshold PRISM scores or project status
2. **Draw attention to a specific element:** Highlight the currently selected project or the project at risk
3. **Show a trend or change:** In PI trend chart, use a different color for the revised forecast vs. actual line
4. **Group similar elements:** Same color family for all projects in the same strategic bucket

**Color palette guidelines:**
- Use 3–5 distinct hues maximum
- Ensure color-blind accessibility: avoid red-green combinations as the only distinction; use shape or pattern as a secondary encoding
- Sequential palettes (for ordered data like PI rank): one hue, varying saturation/lightness
- Diverging palettes (for data centered on a threshold): two hues diverging from a neutral midpoint (e.g., blue-to-gray-to-red for above/at/below threshold)
- Categorical palettes (for bucket types): 4–6 distinct hues with equal perceptual weight

**Starting gray forces discipline:** "Making all the lines gray (top-right) forces you to make purposeful, strategic decisions about where you want to direct your reader's attention." — Schwabish (2021, p. 45)

---

## Chart-Type Recommendations for AI-PRISM Components

### PRISM Scorecard View

**Primary view: Horizontal bar chart**
- One bar per factor
- Length = mean score (0–10)
- Error bars or range indicator = ±1 std dev from 10 runs
- Color: green if score × weight contributes above-average to total, amber if near threshold, red if below
- Label: mean score displayed at the end of each bar (e.g., "7.3")
- Reference line: vertical dashed line at the factor's "pass" threshold score
- Sort: by factor weight descending (Product Advantage first)

**Supplemental view: Radar chart**
- 7 axes, one per factor
- Filled polygon showing mean score on each axis
- Light gray shaded band showing 10-run range (min to max)
- Keep simple — no data markers, no legend, direct axis labels
- Use only for "shape" comparison, not precise value reading

### ECV / PI Ranking View

**Chart type: Horizontal bar chart (sorted by PI descending)**
- One bar per project
- Length = PI ($K/PD)
- Color: green if above resource-limit line, muted gray if below
- Vertical divider line at resource limit (cumulative FTEs = available FTEs)
- Label: PI value and project name on each bar
- Secondary annotation: ECV value in a small label to the right of the PI bar

### Portfolio Bubble Chart

**Chart type: Scatter chart with sized bubbles (Recharts ScatterChart)**
- X-axis: Probability of success (0–100%)
- Y-axis: ECV ($K)
- Bubble size: required FTEs (clearly legend this — size is low accuracy, must be explicit)
- Color: strategic bucket type (4–6 categorical colors)
- Labels: project name on each bubble (use a short code if bubble is too small)
- Quadrant labels: "Stars" (high Ps, high ECV), "Pearls" (low Ps, high ECV), "Bread & Butter" (high Ps, low ECV), "White Elephants" (low Ps, low ECV)
- Grid: light gray, 2–3 reference lines; no background fill

### PI Trend Chart (Project Monitoring)

**Chart type: Line chart (Recharts LineChart)**
- X-axis: Project elapsed time (months)
- Y-axis: PI ($K/PD)
- Two series: actual PI (solid blue line) and original forecast PI (light gray dashed line)
- Optional third series: revised forecast from current point forward (red dashed line if declining)
- Annotations: mark red flag events with a vertical reference line and label
- End-point labels: label the most recent actual PI value directly on the chart
- Cooper's Figure 1 benchmark: initial PI of $16.7K/PD at month 0 for a typical project

---

## Recharts Implementation Notes

Recharts is a React charting library built on SVG. Key implementation patterns for AI-PRISM:

**Horizontal bar chart (PI ranking):**
```jsx
<BarChart layout="vertical" data={rankedProjects}>
  <XAxis type="number" domain={[0, maxPI]} />
  <YAxis type="category" dataKey="name" width={120} />
  <Bar dataKey="productivityIndex" fill="#22c55e">
    <LabelList dataKey="productivityIndex" position="right" formatter={(v) => `$${v}K/PD`} />
  </Bar>
  <ReferenceLine x={resourceLimit} stroke="#ef4444" strokeDasharray="4 4"
    label={{ value: 'Resource Limit', position: 'top' }} />
</BarChart>
```

**Bubble/scatter chart:**
```jsx
<ScatterChart>
  <XAxis dataKey="probSuccess" name="P(success)" unit="%" domain={[0, 100]} />
  <YAxis dataKey="ecv" name="ECV" unit="K" />
  <ZAxis dataKey="requiredFTEs" range={[50, 500]} name="FTEs Required" />
  <Scatter data={projects} fill="#3b82f6">
    <LabelList dataKey="shortCode" position="center" style={{ fill: 'white', fontSize: 10 }} />
  </Scatter>
  <ReferenceLine x={50} stroke="#9ca3af" strokeDasharray="2 2" />
  <ReferenceLine y={0} stroke="#9ca3af" strokeDasharray="2 2" />
</ScatterChart>
```

**Radar chart (supplemental PRISM view):**
```jsx
<RadarChart data={prismFactors}>
  <PolarGrid stroke="#e5e7eb" />
  <PolarAngleAxis dataKey="factor" tick={{ fontSize: 11 }} />
  <PolarRadiusAxis angle={90} domain={[0, 10]} tickCount={3} tick={false} />
  <Radar name="Mean" dataKey="mean" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.3} />
  <Radar name="Range" dataKey="max" stroke="none" fill="#93c5fd" fillOpacity={0.15} />
</RadarChart>
```

**Line chart (PI trend):**
```jsx
<LineChart data={piTrend}>
  <XAxis dataKey="month" label={{ value: 'Elapsed Months', position: 'insideBottom' }} />
  <YAxis label={{ value: 'PI ($K/PD)', angle: -90, position: 'insideLeft' }} />
  <Line type="monotone" dataKey="actualPI" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3 }} />
  <Line type="monotone" dataKey="forecastPI" stroke="#9ca3af" strokeDasharray="5 5" dot={false} />
  <ReferenceLine x={redFlagMonth} stroke="#ef4444" label="Red Flag" />
</LineChart>
```

---

## Open Questions & Conflicts

**Q1: Radar chart for PRISM — appropriate or not?** Radar charts rank low on perceptual accuracy (they use angle, a rank-5 encoding). However, they are widely used for multi-factor scoring because they convey "shape" — overall profile strength. Schwabish does not explicitly address radar charts in the available pages. Recommendation: use bar chart as primary (Guideline 1: Show the Data accurately), radar as supplemental with a clear label explaining its purpose.

**Q2: Color-blind accessibility.** The green/amber/red status system used throughout AI-PRISM fails for red-green color blindness (~8% of males). Must add a secondary encoding: use filled circle (green), triangle (amber), and X (red) as shape indicators. Or use a blue/gray/red diverging palette instead of green/amber/red.

**Q3: Dynamic title generation.** Guideline 3 recommends active, data-driven titles. Generating these dynamically requires NLP/LLM integration. For MVP, provide a set of template titles with conditional logic (e.g., "if max(PI) > 2 × min(PI), title = 'Portfolio Range Is Wide — Review Lower Quadrant'"). Full LLM-generated titles are a later feature.

**Q4: Label crowding in bubble charts.** With >15 projects in the portfolio, direct labels on bubbles will overlap. Solutions: (a) abbreviate to 3-letter project codes; (b) use click-to-reveal labels with tooltip; (c) use a linked table below the chart that highlights the corresponding bubble on hover.

---

## Sources Consulted

- Schwabish, J. (2021). *Better Data Visualizations*. Columbia University Press. Pages 29–68 (Chapters 1–3: Perceptual Rankings, Five Guidelines, Form & Function).
- Cleveland, W.S. & McGill, R. (1984). "Graphical Perception: Theory, Experimentation, and Application to the Development of Graphical Methods." *Journal of the American Statistical Association* 79(387): 531–554. (Cited by Schwabish.)
- Cairo, A. (2016). *The Truthful Art*. New Riders. (Perceptual ranking diagram source, cited by Schwabish.)
- Cooper, R.G. (2021). "Unlocking 'Pipeline Gridlock'." Figures 1, 2, 5, 6 (PI trend chart, resource allocation chart, project ranking chart formats).

---

## Related Reports

- [UI/UX Patterns](13-ui-ux-patterns.md) — dashboard layout patterns, scoring interface design, and progressive disclosure principles for the same PrismOS views
- [Portfolio Management](04-portfolio-management.md) — bubble diagram specifications and portfolio visualization requirements that dataviz principles apply to
- [PRISM Scoring Model](01-prism-scoring-model.md) — the strengths/weaknesses waterfall chart and radar chart specifications for PRISM factor display
- [R&D Metrics & ISO 56000](17-rd-metrics-iso56000.md) — KPI dashboard design requirements where these visualization guidelines apply
- [Consulting Reports Survey](11-consulting-reports-survey.md) — IRI Technology Value Pyramid and McKinsey conversion metrics that need dashboard visualization
