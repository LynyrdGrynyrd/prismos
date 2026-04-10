# Planview, Sopheon & PPM Tools — R&D Capacity Planning Approaches

**Sources**: Planview product documentation (2024–2025); Sopheon/Wellspring Accolade documentation (2025); Microsoft Project for the Web (2024); Sciforma PPM (2024)
**Topic**: Commercial tool approaches to R&D capacity planning and resource allocation

---

## Tool Comparison: Capacity Planning Approaches

### Planview (Enterprise Portfolio & Resource Management)

Planview is the market leader for enterprise resource capacity planning in R&D:

**Capacity model**:
- **Supply side**: Role-based capacity pools (e.g., "Mechanical Engineers: 12 FTEs, 1,920 hours/year each"). Capacity = headcount × available hours × utilization target (typically 75–85%)
- **Demand side**: Projects request resources by role, skill, and time period. Demand is aggregated from project schedules.
- **Gap analysis**: Demand vs. supply by role, time period, and business unit. Visualized as stacked bar charts with over/under-allocation highlighted in red/green.
- **What-if scenarios**: Drag projects in/out of the portfolio to see the capacity impact in real time.

**Key features**:
- Resource waterfall chart: shows how capacity is consumed over time as projects progress through stages
- Skill-type decomposition: distinguishes between "total FTE headcount" and "FTEs with the right skills"
- Time-phased demand: resource needs are not flat — they peak during development stages and taper during scoping/launch
- Integration with financials: resource cost = hours × blended rate per role

### Sopheon Accolade (now Wellspring)

Sopheon focuses on innovation-specific portfolio management:

**Capacity model**:
- **Resource pools** defined by functional group (R&D, Marketing, Manufacturing, Regulatory)
- **Stage-gate-aware scheduling**: resource demand profiles are linked to stage-gate stages — each stage has a typical resource profile (e.g., Scoping requires 0.5 FTE for 3 months; Development requires 3 FTEs for 12 months)
- **Pipeline loading chart**: shows total resource demand vs. capacity across all active projects, broken down by stage
- **Balance scorecard**: combines resource utilization with strategic alignment and financial value metrics

**Key differentiator**: Stage-gate integration. Resource demand is automatically derived from stage definitions and project timelines, reducing manual resource planning effort.

### Microsoft Project / Project for the Web

**Capacity model**:
- **Resource sheet**: named resources with capacity (hours/day), cost rate, calendar
- **Resource leveling**: automatic detection and resolution of over-allocation by delaying tasks
- **Resource usage views**: time-phased view of assigned vs. available hours per resource
- **Limited portfolio view**: Project for the Web has basic portfolio dashboards but lacks the strategic bucket / stage-gate integration of dedicated PPM tools

**Limitation for R&D**: Microsoft Project is task-oriented, not portfolio-oriented. It works well for individual project scheduling but does not natively answer "which projects should we fund given our resource constraints?"

### Sciforma PPM

**Capacity model**:
- **Role-based capacity planning** with configurable time periods (monthly, quarterly)
- **Pipeline capacity chart**: total demand stacked by project vs. available capacity line
- **Scenario comparison**: side-by-side capacity views for different portfolio scenarios
- **Stage-gate templates**: predefined resource profiles per stage type

---

## Common Patterns Across Tools

1. **Role-based, not person-based**: All enterprise tools plan at the role/skill level, then assign named individuals. PrismOS should follow this pattern.
2. **Time-phased demand**: Resource needs change across project lifecycle. A flat "total resources remaining" number is insufficient for capacity planning.
3. **Supply = FTEs × utilization rate × available days**: The utilization rate (75–85% for R&D) accounts for non-project time (admin, training, PTO).
4. **Demand aggregation**: Sum resource needs across all active projects by time period to detect bottlenecks.
5. **What-if capability**: The ability to add/remove projects and instantly see the capacity impact is the core value proposition.

---

## Relevance to PrismOS

- PrismOS's scenario optimizer already does "what-if" for financial value (ECV). Extending it to show resource capacity impact is a natural next step.
- The role-based capacity model should be added to PrismOS's data model: `ResourcePool { role, headcount, utilizationRate, availableHoursPerYear }`
- Time-phased demand is a Phase 5 feature (requires project scheduling); Phase 4 can use flat resource demand per project.
- The pipeline loading chart (demand vs. capacity by time period) is the core visualization for the resource allocation dashboard.
