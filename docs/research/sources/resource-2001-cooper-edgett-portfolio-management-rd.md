# Cooper & Edgett — Portfolio Management for New Products (2001–2024)

**Authors**: Robert G. Cooper, Scott J. Edgett, Elko J. Kleinschmidt
**Key Publications**: *Portfolio Management for New Products* (2001, 2nd ed.); Cooper et al. (2024) IRI Portfolio Study; Cooper (2023) *Winning at New Products* (6th ed.); Cooper (2025) RTM PRISM validation
**Topic**: R&D resource allocation methods, right-sizing the NPD pipeline

---

## Key Concepts

### Resource Allocation as the Core Portfolio Problem

Cooper and Edgett define portfolio management as fundamentally a resource allocation problem: "a dynamic decision process whereby a business's list of active new product projects is constantly updated and revised... resources are allocated and reallocated to the active projects." The three goals of portfolio management are:
1. **Value maximization** — allocate resources to maximize the total commercial value of the portfolio
2. **Balance** — achieve the right mix of projects across risk, reward, time horizons, and innovation types
3. **Strategic alignment** — ensure spending mirrors strategic priorities

### Right-Sizing the Pipeline

Cooper's "pipeline gridlock" concept holds that most firms have 2–3× more active projects than their resources can support. The consequence: every project is under-resourced, cycle times stretch 30–50%, and market windows close. The solution is not more resources but fewer, better-resourced projects.

**The Resource Capacity Analysis method**:
1. Count total available R&D person-days (FTEs × working days per year × utilization rate)
2. Sum the resource demands of all active projects (from project plans)
3. Compare: if demand exceeds supply by >20%, the pipeline is gridlocked
4. Force-rank projects by PI; draw a line at the resource limit; projects below the line go on hold

### FTE-Based Resource Planning

Cooper explicitly recommends FTE-based (person-day/person-month) resource planning over cost-based, because:
- R&D work is labor-intensive; capital equipment is rarely the binding constraint
- FTE tracking exposes skill-type bottlenecks (e.g., "we have enough total headcount but not enough polymer chemists")
- Cost-based planning hides the fact that one $200K/yr senior engineer ≠ two $100K/yr junior engineers

### Productivity Index for Prioritization

PI = ECV / Resources Remaining. This is the marginal return per unit of resource invested. Projects are force-ranked by PI; the portfolio is filled from top of the PI list until resources are exhausted. The "resources remaining" denominator is critical — it represents the future investment required, not the sunk cost.

### Strategic Buckets for Resource Allocation

Strategic Buckets translate strategic intent into resource allocation:
1. Define buckets by dimension (project type, strategic arena, market, time horizon)
2. Set target allocation percentages per bucket (leadership decision)
3. Within each bucket, rank projects by PI until the bucket's resource envelope is filled
4. Annual review cycle to adjust bucket targets based on strategic shifts

The typical 70:20:10 split (core : adjacent : transformational) is widely cited but not prescriptive — bucket design should reflect the specific company's strategy.

---

## Relevance to PrismOS

- PrismOS already implements PI-based ranking and Strategic Buckets visualization
- Missing: resource capacity analysis (total FTE supply vs. demand), pipeline gridlock metric, per-skill-type resource tracking
- The FTE-based approach is the canonical model for PrismOS's resource allocation dashboard
- Cooper's force-ranking method directly maps to the scenario optimizer's greedy-by-PI algorithm
