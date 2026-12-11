# Two-minute walkthrough

A script for showing PrismOS to a first-time visitor, on the sample data. Use a fresh browser window at 1440 px wide, so the sample data and its strip show. `e2e/walkthrough.spec.ts` follows these beats by the names in bold: rename a screen or a control and it fails.

| Time | Screen | Do | Say |
|-|-|-|-|
| 0:00 | Landing page | Click **Case Study**. | PrismOS is a free, open-source portfolio tool built on Bob Cooper's published methods. This case study walks one project through Gate 4. |
| 0:15 | Case study, then the dashboard | Click **Open the dashboard**. On **Portfolio Dashboard**, point at the KPI row (**$20.8M**), then the **Portfolio Map**. | Eight active projects worth $20.8M in expected value. The map puts the odds of success across and value up; the top-right ones are Pearls. |
| 0:30 | Pipeline | Click **Pipeline** in the sidebar. Tab to the **PI** column header and press Enter twice (highest first). Tab down to the third row, **Halogen-Free Flame-Retardant PA6**, and press Enter. | Productivity index is ECV divided by the money still to spend. Sorting by it shows where the next dollar works hardest. |
| 0:45 | Project overview | Scroll through **Customer Qualification** and **Gate Reviews**. | Each customer's trials are tracked here, and every gate decision is recorded against its criteria, so the history explains why the project is still funded. |
| 1:00 | PRISM | Click **PRISM** under the project name. Point at the **Total PRISM Score** (**74.4**), the seven criteria, then **Ps (PRISM estimate)** (**68.5%**) and the note under it. | Three raters scored seven weighted criteria: 74.4 of 100. That predicts a 68.5% chance of success, an approximation, as the note says. |
| 1:15 | Financials | Click **Financials**. Point at **Gate-specific ECV (Gate 4)** (**$8,124,537**). Open the **Monte Carlo** tab and click **Run 10,000 Simulations**; the **ECV Distribution** appears. | At Gate 4, money already spent drops out: ECV is $8.1 million. Ten thousand simulations show how wide that estimate really is. |
| 1:30 | One-pager | Click **One-pager**, then **Print**. Show the preview and cancel. | The one-pager is the brief a gatekeeper reads before the meeting, ready to print. |
| 1:40 | Portfolio review pack | Click **Portfolio** in the sidebar, then **Review pack**. On **Portfolio Review**, point at **Ranked by Productivity Index**. | For the portfolio review, the pack ranks every project by productivity index and checks the split against strategic bucket targets. |
| 1:55 | Case study | Click **Dashboard** in the sidebar, then **Case Study** in the sample-data strip. | Everything stays in your browser, and the code is MIT-licensed. Start with the case study, then load your own projects. |

Timed dry run (owner): under 2:15.
