# Multi-Project Resource Scheduling with Stage-Gate Constraints

**Sources**: Henriksen & Traynor (1999), Archer & Ghasemzadeh (1999), Solak et al. (2010), Hans et al. (2007, Annals of OR), Browning & Yassine (2010, JPIM)
**Topic**: Academic approaches to resource-constrained multi-project scheduling in NPD/R&D environments

---

## Key Approaches

### 1. Resource-Constrained Multi-Project Scheduling Problem (RCMPSP)

The RCMPSP extends the classic RCPSP (Resource-Constrained Project Scheduling Problem) to multiple concurrent projects sharing a common resource pool. In R&D settings, the constraint is typically researcher headcount by skill type.

**Formulation**:
- n projects, each with activities (stages) and precedence constraints (gates)
- k resource types (e.g., chemists, engineers, market analysts)
- Each activity requires a specified number of resource units per time period
- Objective: minimize total makespan (or maximize portfolio NPV) subject to resource availability

**Complexity**: NP-hard even for single project scheduling. Practical R&D portfolios (20–100 projects) require heuristic or metaheuristic approaches.

### 2. Archer & Ghasemzadeh (1999) — PASS Framework

The "Project Assessment, Selection and Strategy" (PASS) framework integrates:
1. **Strategic screening** — filter by strategic fit
2. **Individual project assessment** — score and value each project
3. **Portfolio optimization** — ILP-based selection subject to resource constraints
4. **Portfolio adjustment** — interactive adjustment with bubble diagrams

**Resource handling**: PASS uses a resource constraint matrix where rows = resource types, columns = time periods. The ILP selects projects such that the sum of resource demands does not exceed the capacity in any cell.

### 3. Solak et al. (2010) — Optimization Under Endogenous Uncertainty

Solak's model captures a critical R&D feature: project outcomes (success/failure at each stage) affect which projects proceed and thus affect future resource demand. This "endogenous uncertainty" means resource planning must account for probabilistic project survival rates.

**Key insight**: If each project has a 50% probability of passing each gate, a portfolio of 20 projects entering Stage 1 will (in expectation) have only 5 projects reaching Stage 3. Planning resources for 20 projects at Stage 3 capacity is wasteful; planning for 5 may leave capacity idle if more projects succeed.

**Stochastic programming formulation**: Uses scenario trees where each scenario represents a different combination of project pass/fail outcomes. The expected-value solution hedges resource allocation across scenarios.

### 4. Hans et al. (2007) — Hierarchical Resource Planning

Hans proposes a three-level planning hierarchy for multi-project R&D environments:
1. **Strategic level** (annual): Allocate total R&D budget and headcount across business units / strategic buckets
2. **Tactical level** (quarterly): Assign resource capacity to specific projects, balancing demand across the portfolio
3. **Operational level** (weekly/daily): Assign named individuals to tasks within projects

**Key insight for PrismOS**: Most portfolio tools (including PrismOS's current optimizer) operate at the strategic level only. The tactical level — "given these approved projects, can we actually schedule them without resource conflicts?" — is where gridlock becomes visible.

### 5. Browning & Yassine (2010) — Activity Network Design

Browning and Yassine study how NPD activity networks (the internal structure of projects) interact with resource constraints at the portfolio level. They find:
- **Overlapping stages** (concurrent engineering) increases peak resource demand but reduces cycle time
- **Sequential stages** (traditional stage-gate) smooths resource demand but increases cycle time
- **The portfolio-level trade-off**: allowing more overlap per project means the portfolio needs more total resources at peak

---

## Resource-Constrained Portfolio Optimization

The intersection of portfolio selection and resource scheduling creates a two-layer problem:

**Layer 1 (Selection)**: Which projects to fund? → ILP / greedy-by-PI
**Layer 2 (Scheduling)**: Given selected projects, can we schedule them without resource conflicts? → RCMPSP

Most commercial tools solve Layer 1 and check Layer 2 heuristically. Academic methods attempt to solve both simultaneously but at much higher computational cost.

**Practical heuristic** (from Hans 2007): Solve Layer 1 first (portfolio selection), then check Layer 2 (resource feasibility). If infeasible, remove the lowest-PI project and re-check. Iterate until feasible. This is a simple "selection → feasibility check → prune" loop that works well for portfolios of 20–100 projects.

---

## Relevance to PrismOS

- PrismOS's scenario optimizer solves Layer 1 (greedy-by-PI selection). Adding a Layer 2 feasibility check would detect resource conflicts.
- The Hans hierarchical model maps to PrismOS's architecture: Strategic Buckets (strategic level) → Resource Dashboard (tactical level) → individual assignment (operational level, out of scope for PrismOS)
- Solak's endogenous uncertainty model connects to PrismOS's Monte Carlo ECV simulation: probabilistic gate pass rates affect expected resource demand
- Phase 4 should implement the "selection → feasibility check → prune" heuristic; full RCMPSP is Phase 5 material
