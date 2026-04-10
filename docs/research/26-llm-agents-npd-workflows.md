# LLM Agents for NPD Workflows: Architecture, Automation, and Data Flywheel Design

**Prepared for:** PrismOS Development (Phase 5+ Planning)
**Date:** April 2026
**Purpose:** Survey LLM agent architectures, multi-agent patterns, and data flywheel designs applicable to automating NPD workflows within PrismOS, with specific focus on Stage-Gate process automation per Cooper's "Stage-Gate Agentic" vision

---

## Executive Summary

Cooper's "Stage-Gate Agentic" (2026) envisions autonomous AI agents performing activities that currently require substantial cross-functional effort: building business cases, product design and testing, launch planning, and preparing gate deliverables. This vision aligns with a maturing ecosystem of LLM agent frameworks (LangGraph, CrewAI, AutoGen), multi-agent deliberation patterns, and retrieval-augmented generation architectures that have reached production readiness in 2025-2026.

PrismOS is uniquely positioned to become the orchestration layer for agentic Stage-Gate workflows. The platform already implements the PRISM scoring model, ECV calculations, portfolio optimization, and the AI-PRISM prompt generation pipeline. Extending these into an agent-native architecture would enable: (1) automated gate deliverable preparation, (2) multi-agent PRISM scoring with structured deliberation, (3) RAG-grounded evaluations over project-specific data, and (4) a data flywheel that improves scoring accuracy as the organization accumulates gate decisions and post-launch outcomes.

**Key finding**: At ~2,000 tests/year, PrismOS can accumulate enough labeled decision data within 12-18 months to begin meaningful model calibration, creating a defensible competitive advantage through a self-improving scoring system.

**Risk warning**: Hallucination, bias amplification, and accountability gaps are serious risks. Gate decisions (Go/Kill/Hold) must remain human-controlled. Agents prepare and recommend; humans decide.

---

## 1. Cooper's Stage-Gate Agentic Vision (2026)

### Activities Agents Would Perform Autonomously

Cooper envisions AI agents with true agency — systems that interpret their environment, make decisions, execute tasks, and adapt with minimal human guidance. Specific activities:

| Activity | Stage-Gate Phase | Current State | Agentic Future |
|-|-|-|-|
| Market research synthesis | Stage 1 (Scoping) | Manual desk research | Agent retrieves, synthesizes, scores source quality |
| Business case building | Stage 2 (Build Business Case) | Cross-functional team effort | Agent assembles financials, market sizing, risk analysis |
| Product design & simulation | Stage 3 (Development) | Engineering team | Design-simulation-optimization loop (Siemens, Dassault, GE, Autodesk) |
| Test planning & analysis | Stage 4 (Testing & Validation) | QA/validation team | Agent designs test protocols, analyzes results |
| Launch planning | Stage 5 (Launch) | Marketing team | Agent drafts go-to-market, channel plans |
| Gate deliverable preparation | All gates | Manual assembly | Agent synthesizes evidence, prepares scorecards |
| PRISM scoring recommendations | All gates | AI-PRISM (semi-automated) | Fully agentic with cross-model validation |

### Human Role in Stage-Gate Agentic

Cooper is explicit: **gates remain human-controlled decision points**. The future is partnership — AI handles information-intensive tasks while humans provide strategic vision and make Go/Kill/Hold decisions. This is consistent with the human-in-the-loop patterns documented in Section 6 below.

### Companies Building Agentic Platforms

Siemens, Dassault, GE, and Autodesk are building integrated platforms where design, simulation, optimization, prototyping, and testing operate as a continuous loop. These are primarily engineering-focused. **No company has yet built an agentic platform for NPD portfolio management and gate decision support** — this is PrismOS's opportunity.

---

## 2. LLM Agent Architectures (2024-2026)

### Taxonomy

Recent surveys (2025-2026) organize LLM agents into four categories:

1. **Reasoning-enhanced agents** — Chain-of-thought, tree-structured deliberation (ReAct, Tree-of-Thoughts). The agent thinks step-by-step before acting.
2. **Tool-augmented agents** — Extend LLM capabilities via external APIs, databases, and knowledge bases (Toolformer, HuggingGPT). The agent calls functions.
3. **Multi-agent systems** — Multiple agents collaborate through communication protocols (CrewAI, AutoGen, LangGraph). Agents specialize and coordinate.
4. **Memory-augmented agents** — Maintain persistent context across sessions (MemGPT). The agent remembers.

### The ReAct Pattern

ReAct (Reason + Act) is the foundational pattern for most agent frameworks. The loop:
1. **Thought**: Reason about the current state and what to do
2. **Action**: Execute a tool call (API, database query, calculation)
3. **Observation**: Process the result
4. **Repeat** until task complete

For NPD workflows, this maps to: reason about project data, retrieve relevant documents, calculate PRISM scores, observe results, decide next action.

### Paradigm Shift: Pipeline to Model-Native

Two coexisting paradigms:
- **Pipeline-based** (current): External orchestration logic coordinates planning, tool use, and memory. Frameworks: LangGraph, CrewAI, AutoGen.
- **Model-native** (emerging 2025-2026): Capabilities internalized within model parameters. Models like o1/o3 embed extended reasoning natively.

PrismOS should target pipeline-based architecture for Phase 5 (proven, controllable) with an eye toward model-native capabilities as they mature.

### Multi-Agent Framework Comparison

| Feature | LangGraph | CrewAI | AutoGen/AG2 |
|-|-|-|-|
| **Orchestration** | Directed graph, conditional edges | Role-based crews | Conversational GroupChat |
| **State persistence** | Built-in checkpointing + time travel | Sequential task output | In-memory conversation |
| **Task success benchmark** | 87% | 82% | ~80% |
| **Learning curve** | Moderate-high | Low (20 lines) | Moderate |
| **MCP support** | Deep (tools as graph nodes) | Adding | Mature |
| **Best for** | Production workflows with durability | Role-based team simulation | Debate/group decision |
| **NPD mapping** | Gate review pipelines | Cross-functional teams | Multi-evaluator scoring |

**Recommendation for PrismOS**: LangGraph for the core gate review pipeline (state persistence, human-in-the-loop checkpoints, production durability). CrewAI-style role abstraction for agent team composition. AutoGen's debate pattern for multi-evaluator PRISM scoring.

---

## 3. LLM Agents for Business Process Automation

### Market Context

The AI agents market grew from $5.4B (2024) to $7.6B (2025), projected to reach $50.3B by 2030. Industry research shows 85% of organizations have integrated AI agents into at least one workflow, with business process automation leading at 64% of deployments. Per LangChain's 2026 State of AI Agents report, 57% of organizations have agents in production.

### What Works in Enterprise Workflows

Proven enterprise agent applications in 2025-2026:

1. **Document assembly and analysis** — Agents synthesize reports from multiple sources, extract key data, populate templates
2. **CRM automation** — Agents triage leads, update records, draft communications
3. **Compliance checking** — Agents audit documents against regulatory requirements
4. **Financial analysis** — Agents build models, run scenarios, generate summaries
5. **Support case resolution** — Agents diagnose, research, draft responses, escalate when needed

### Relevance to NPD Workflows

Every proven enterprise application has a direct NPD analog:

| Enterprise Pattern | NPD Application |
|-|-|
| Document assembly | Gate deliverable preparation |
| CRM automation | Innovation pipeline management |
| Compliance checking | Gate criteria validation |
| Financial analysis | ECV/PI/NPVI calculation from project data |
| Case resolution | Project issue triage and recommendation |

---

## 4. AI for Project Scoring and Evaluation

### Current State: AI-PRISM

Cooper's AI-PRISM validation (IEEE EMR, 2025) established the baseline:
- 13 real projects scored across 10 runs using Perplexity Pro
- Cross-model R² = 96.8% (Perplexity Pro vs. DeepSeek R1)
- AI standard deviations half those of human evaluators
- Positioned as "additional evaluator," not autonomous decision-maker

### Beyond AI-PRISM: Agentic Scoring

The next evolution moves from "run a prompt 10 times" to structured agentic scoring:

**Phase 1 — Current (AI-PRISM)**: Single-agent, single-prompt, 10-run reliability method. PrismOS already implements this.

**Phase 2 — Multi-Agent Scoring**: Multiple specialized agents score different PRISM factors:
- Market Analyst agent scores MA (Market Attractiveness) and CNL (Customer Need Level)
- Technical Analyst agent scores TF (Technical Feasibility) and LTS (Leverages Tech Strengths)
- Commercial Analyst agent scores PA (Product Advantage) and LMS (Leverages Marketing Strengths)
- Environmental Analyst agent scores EF (Environmental Factors)
- Each agent has domain-specific system prompts, tools, and RAG context

**Phase 3 — Deliberative Scoring**: Agents debate their assessments, surface disagreements, and converge through structured protocols. Debate transcripts become natural explainability artifacts.

**Phase 4 — Calibrated Scoring**: Agents reference historical project outcomes (post-launch value realization data) to ground scores in empirical evidence. The data flywheel kicks in.

### LLM-as-Judge Evaluation Patterns

The broader AI evaluation ecosystem (2025-2026) provides patterns directly applicable to PRISM scoring:
- **Structured rubrics**: Define scoring criteria as structured evaluation templates
- **Multi-judge panels**: Multiple LLMs evaluate independently, aggregate scores
- **Calibration sets**: Known-good examples anchor the scoring distribution
- **Deterministic scoring components**: DAG metrics avoid LLM-judge non-determinism for objective criteria
- **Quality monitoring**: Track score distributions over time to detect drift

---

## 5. Multi-Agent Systems for Decision Support

### Deliberation Patterns

Research from ACL Findings 2025 systematically compared decision protocols:

| Protocol | Best For | Improvement | Mechanism |
|-|-|-|-|
| **Voting** | Reasoning tasks | +13.2% accuracy | Independent judgments aggregated |
| **Consensus** | Knowledge tasks | +2.8% accuracy | Deliberation converges to shared answer |
| **Debate** | Complex judgments | Variable | Structured argumentation surfaces evidence |

### Design Recommendations for PrismOS Multi-Agent Scoring

Based on the research:

1. **Deploy best-available LLMs** — scoring quality correlates with model capability
2. **Use balanced heterogeneous teams** — e.g., Claude + GPT + Gemini, not three instances of the same model
3. **Limit debate depth** — one pass is usually sufficient; more rounds add latency without accuracy
4. **Hide confidence scores between agents** — prevents over-confidence cascades
5. **Require explicit agree/disagree with justification** — generates explainability artifacts
6. **Match protocol to task**: Voting for per-factor PRISM scoring (reasoning task), consensus for overall project assessment (knowledge task)

### PrismOS Debate Zone Integration

PrismOS already has a "Debate Zone" UI feature. Multi-agent deliberation would feed directly into this:
- Agent A (Claude) scores PA = 7.2, cites strong differentiation from customer interviews
- Agent B (GPT) scores PA = 5.8, cites weak competitive moat from market analysis
- Structured disagreement surfaced for human reviewer with supporting evidence from both sides
- Human gatekeeper makes informed decision with full visibility into AI reasoning

---

## 6. Human-in-the-Loop Patterns

### Three Levels of Oversight

The 2025-2026 consensus architecture uses calibrated autonomy:

| Level | Pattern | When to Apply | PrismOS Application |
|-|-|-|-|
| **HOOL** (Human-out-of-loop) | Full autonomy | Low-stakes, reversible, high-confidence | Data gathering, report drafting, document retrieval |
| **HOTL** (Human-on-the-loop) | Monitored autonomy | Moderate-risk, high-frequency | PRISM score generation, business case assembly |
| **HITL** (Human-in-the-loop) | Approval required | High-stakes, irreversible | Gate decisions (Go/Kill/Hold), budget allocation |

### Calibrated Autonomy for PrismOS

The system should dynamically adjust oversight based on:

1. **Confidence signal**: The 10-run standard deviation already provides this. Scores with std dev < 5% can proceed with HOTL; std dev > 10% triggers HITL review.
2. **Decision reversibility**: Scoring recommendations are reversible (HOTL). Gate decisions are high-impact (HITL).
3. **Track record**: As the system accumulates validated predictions (see Section 8), confidence thresholds can relax.
4. **Regulatory compliance**: EU AI Act and emerging regulations may mandate HITL for certain decision types regardless of confidence.

### Cooper's Position

Cooper is explicit across all 2024-2026 publications: AI is an "additional evaluator," not an autonomous decision-maker. Gates must remain human-controlled. This aligns perfectly with the HITL requirement for gate decisions while allowing HOTL/HOOL for preparatory work.

---

## 7. Retrieval-Augmented Generation for Domain-Specific Scoring

### Why RAG Matters for PRISM Scoring

PRISM scoring requires grounding in project-specific evidence: market research reports, customer interview transcripts, technical feasibility studies, competitive intelligence, financial projections. Without RAG, LLMs score based on general knowledge — useful but not sufficient for organization-specific decisions.

### RAG Architecture for PrismOS

**Per-Factor Retrieval Strategy**:

| PRISM Factor | Required Data Sources | RAG Approach |
|-|-|-|
| PA (Product Advantage) | Customer interviews, competitive analysis, VOC data | Semantic search over project documents |
| MA (Market Attractiveness) | Market sizing reports, growth forecasts, competitor data | Structured data + document retrieval |
| LMS (Marketing Strengths) | Distribution channel data, brand equity assessments | Organization knowledge base |
| LTS (Tech Strengths) | Patent portfolio, R&D capabilities, manufacturing data | Graph RAG over technology relationships |
| CNL (Customer Need) | VOC data, survey results, pain point analysis | Semantic search over customer research |
| TF (Technical Feasibility) | Prior project outcomes, TRL assessments, prototype data | Structured + historical outcome data |
| EF (Environmental Factors) | Regulatory databases, sustainability reports | Structured regulatory data + trend analysis |

### Source Quality Rating

Cooper's "Moneyball" paper (2026) introduces a Source Quality Rating Framework for weighting information by credibility. This maps directly to RAG evaluation:
- **Primary sources** (customer interviews, internal data): High weight
- **Secondary sources** (market reports, industry analyses): Medium weight
- **Tertiary sources** (LLM general knowledge, web searches): Low weight

The RAG pipeline should tag retrieved passages with source quality ratings and surface these alongside PRISM scores for transparency.

### Graph RAG Opportunity

PrismOS's data model already contains rich relationships: projects linked to technologies, markets, teams, strategic buckets, and gate outcomes. A knowledge graph over this data enables multi-hop reasoning: "How did projects with similar technology profiles and market positions perform at this gate historically?"

---

## 8. Data Flywheel Architecture

### The PrismOS Data Flywheel

At ~2,000 tests/year, PrismOS has a natural data flywheel opportunity:

```
Score Project (AI-PRISM)
    |
    v
Gate Decision (Human: Go/Kill/Hold)
    |
    v
Project Execution (Stages progress)
    |
    v
Post-Launch Outcome (Revenue, cost, timeline vs projected)
    |
    v
Labeled Training Data (PRISM score + decision + outcome)
    |
    v
Model Calibration (Refine Ps lookup, adjust scoring)
    |
    v
Better Scoring (Next cycle)
```

### Data Signals to Capture

| Signal | Type | Value | When Available |
|-|-|-|-|
| AI-PRISM scores (all 10 runs, per factor) | Raw prediction | Baseline | Immediately |
| Human gatekeeper scores | Expert judgment | Calibration anchor | At gate review |
| Gate decision (Go/Kill/Hold) | Label | Decision outcome | At gate review |
| Human edits to AI scores | Implicit feedback | Correction signal | During review |
| Debate transcripts | Reasoning trace | Explainability + training | During scoring |
| Post-launch actual vs projected | Ground truth | Ps calibration | 12-36 months later |
| Project cancellation reasons | Failure label | Negative training data | At cancellation |

### Flywheel Stages

**Stage 1 — Cold Start (Months 0-6)**: Seed with Cooper's 16 published calibration points. Score projects using AI-PRISM. Capture human corrections. No model updates yet — accumulate data.

**Stage 2 — Calibration (Months 6-18)**: With ~1,000-2,000 scored projects, begin analyzing: Do AI scores predict gate decisions? Where do AI and human scores diverge systematically? Update prompt templates based on systematic biases found.

**Stage 3 — Outcome Feedback (Months 18-36)**: Early projects begin reaching post-launch review. Compare PRISM scores at Gate 3 to actual market outcomes. Begin empirical Ps calibration — the lookup table becomes organization-specific.

**Stage 4 — Continuous Learning (Month 36+)**: Sufficient data for statistical validation. The Ps model is now calibrated to the organization's specific context (industry, risk tolerance, market segment). New projects scored against organization-specific priors, not just Cooper's general calibration.

### Anti-Sycophancy Safeguards

The OpenAI GPT-4o sycophancy incident (April 2025) is a warning: optimizing for user satisfaction can produce a system that confirms biases rather than challenging them. Safeguards:

1. **Track score distribution over time** — if scores drift upward, the system may be adapting to user preferences rather than project quality
2. **Maintain devil's advocate agent** — one agent in the scoring panel is prompted to challenge optimistic assessments
3. **Anchor to outcomes** — calibrate against post-launch data, not user satisfaction with scores
4. **Blind comparison** — periodically re-score historical projects without revealing prior scores to detect drift

---

## 9. Anthropic Claude Tool Use and Agent SDK

### Why Claude for PrismOS Agents

1. **Extended thinking**: Claude's extended thinking mode supports the multi-step reasoning required for PRISM scoring
2. **Tool use maturity**: Structured tool calls, parallel execution, result caching
3. **MCP integration**: PrismOS tools as first-class MCP servers
4. **Agent SDK**: Production framework for building agentic features
5. **Context window**: 200K+ tokens accommodates full project documentation for RAG

### MCP Architecture for PrismOS

PrismOS could expose its core capabilities as MCP tool servers:

```
MCP Server: prismos-scoring
  - calculate_prism_score(project_data, factor)
  - calculate_ecv(gate_number, financials)
  - calculate_productivity_index(ecv, resources_remaining)
  - get_historical_scores(similar_projects)

MCP Server: prismos-portfolio
  - optimize_portfolio(projects, constraints)
  - strategic_bucket_analysis(portfolio)
  - scenario_comparison(scenarios)

MCP Server: prismos-knowledge
  - retrieve_project_documents(project_id, factor)
  - get_gate_history(project_id)
  - get_outcome_data(project_id)
```

Any MCP-compatible agent (Claude, GPT, Gemini) could call these tools, enabling model-agnostic agentic workflows. This avoids vendor lock-in while leveraging the best model for each task.

### Tool Search Pattern

PrismOS has many specialized tools (7 PRISM factors, 5 ECV gate formulas, portfolio optimizer, Monte Carlo, FPOM). The Tool Search pattern lets agents discover the right tool on-demand rather than loading all tools into every context — reducing token usage by up to 85%.

---

## 10. Implementation Roadmap for PrismOS Phase 5+

### Phase 5a: Foundation (Months 1-3)

1. **MCP tool servers** — Expose PRISM scoring, ECV, PI, and portfolio optimization as MCP tools
2. **Document ingestion pipeline** — Per-project document store with semantic indexing for RAG
3. **Decision logging** — Capture all gate decisions, scores, and human edits in structured format
4. **Agent scaffold** — LangGraph-based pipeline for gate review preparation

### Phase 5b: Agentic Scoring (Months 3-6)

5. **Specialized scoring agents** — One agent per PRISM factor group with domain-specific prompts and RAG context
6. **Multi-model scoring** — Run scoring across Claude, GPT, and Gemini; aggregate with cross-model validation
7. **Debate protocol** — Structured deliberation between scoring agents; disagreements surfaced in Debate Zone UI
8. **Confidence-based routing** — High-confidence scores auto-populated; low-confidence routed to human review

### Phase 5c: Agentic Gate Preparation (Months 6-9)

9. **Business case assembly agent** — Gathers market data, financial projections, and competitive intelligence to draft gate deliverables
10. **Gate readiness checker** — Agent evaluates whether all required deliverables are complete and consistent
11. **Recommendation synthesis** — Agent prepares a one-page gate recommendation with supporting evidence and risk flags
12. **Integration with existing UI** — Agentic outputs feed into Gate Health Dashboard, PRISM scoring view, and ECV calculator

### Phase 5d: Data Flywheel (Months 9-12)

13. **Outcome tracking integration** — Link post-launch value realization data to historical PRISM scores
14. **Ps calibration pipeline** — Automated analysis comparing predicted Ps to actual outcomes
15. **Prompt optimization** — Use systematic bias analysis to refine scoring prompts
16. **Score drift monitoring** — Dashboard tracking score distributions over time with anomaly alerts

### Phase 6: Advanced Capabilities (Months 12+)

17. **Graph RAG** — Knowledge graph over project-technology-market relationships for multi-hop scoring
18. **Continuous learning** — Organization-specific Ps model trained on accumulated outcome data
19. **Portfolio-level agents** — Agents that optimize across projects, not just score individual ones
20. **External data agents** — Automated market research, patent monitoring, regulatory tracking

---

## 11. Risk Analysis

### Hallucination Risk

| Risk | Severity | Mitigation |
|-|-|-|
| Agent fabricates market data | High | RAG with source attribution; faithfulness metrics; human review of data points |
| Agent generates plausible but wrong financial projections | High | Deterministic calculation tools (not LLM math); Zod schema validation |
| Agent invents competitor information | Medium | Restrict to indexed knowledge base; source quality rating |
| Agent produces confident but wrong PRISM scores | Medium | Multi-model validation; 10-run std dev check; historical comparison |

### Bias Risks

| Risk | Severity | Mitigation |
|-|-|-|
| Sycophancy — system adapts to confirm user preferences | High | Outcome-anchored calibration; devil's advocate agent; blind re-scoring |
| Anchoring — AI scores anchor human judgment | Medium | Present AI scores after (not before) human scores; or present ranges not points |
| Survivorship bias in training data | Medium | Include Kill/Hold outcomes in flywheel data, not just Go decisions |
| Model bias toward certain industries/technologies | Low | Cross-model validation; domain-specific RAG context |

### Accountability Risks

| Risk | Severity | Mitigation |
|-|-|-|
| Who is responsible for a bad gate decision informed by AI? | High | HITL for all gate decisions; clear documentation that AI recommends, human decides |
| Regulatory liability (EU AI Act) | Medium | Maintain human oversight documentation; HITL architecture by design |
| Over-reliance on AI scores | Medium | Training and change management; present scores as ranges with uncertainty |
| Audit trail gaps | Medium | Log all agent actions, tool calls, and reasoning traces; immutable audit log |

### Technical Risks

| Risk | Severity | Mitigation |
|-|-|-|
| LLM API cost at 2,000 tests/year with multi-agent scoring | Medium | Token budgets; cached results; batch processing; model tiering |
| Vendor lock-in to single LLM provider | Medium | MCP-based architecture; model-agnostic tool servers |
| Data privacy — project data sent to LLM APIs | High | On-premise/self-hosted models for sensitive data; data classification |
| System complexity overwhelming users | Medium | Progressive disclosure; simple mode vs. advanced mode |

---

## 12. Agent Architecture Comparison for PrismOS

| Architecture | Pros | Cons | PrismOS Fit |
|-|-|-|-|
| **Single-agent ReAct** | Simple, predictable, easy to debug | Limited parallelism; one perspective | Good for simple gate prep tasks |
| **Multi-agent crew (CrewAI)** | Natural NPD team mapping; role specialization | Coordination overhead; harder to debug | Good for cross-functional analysis |
| **Graph workflow (LangGraph)** | Production-grade; checkpoints; HITL built-in | Steeper learning curve | Best for gate review pipeline |
| **Debate panel (AutoGen)** | Surfaces disagreements; builds trust | Slower; more tokens; diminishing returns past 3-5 agents | Best for PRISM scoring |
| **Hybrid** | Best of each for different tasks | Architectural complexity | Recommended for PrismOS |

**Recommended architecture**: Hybrid approach using LangGraph as the orchestration backbone (state management, checkpointing, human-in-the-loop gates) with CrewAI-style role assignments for specialized scoring agents and AutoGen-style debate for scoring disagreement resolution.

---

## Source Files

Detailed source summaries saved to `docs/research/sources/`:

| File | Topic |
|-|-|
| `agents-2026-cooper-stage-gate-agentic.md` | Cooper's Stage-Gate Agentic vision |
| `agents-2025-llm-agent-architectures-survey.md` | LLM agent architecture taxonomy |
| `agents-2026-multi-agent-frameworks-comparison.md` | CrewAI vs LangGraph vs AutoGen |
| `agents-2025-multi-agent-debate-consensus.md` | Multi-agent debate and consensus |
| `agents-2025-hitl-autonomy-patterns.md` | Human-in-the-loop patterns |
| `agents-2025-data-flywheel-architectures.md` | Data flywheel design |
| `agents-2026-anthropic-claude-agent-sdk-mcp.md` | Claude Agent SDK and MCP |
| `agents-2025-rag-domain-scoring.md` | RAG for domain-specific scoring |

Also references existing source:
| `cooper-2026-stage-gate-agentic.md` | Cooper's Stage-Gate Agentic (full source summary) |

---

## Citations

1. Cooper, R.G. (2026). "Stage-Gate Agentic: The Coming Revolution in the New Product Process." PDMA kHUB.
2. Cooper, R.G. (2026). "Moneyball for New Product Development." PDMA kHUB / IEEE Engineering Management Review.
3. Cooper, R.G. (2025). "From Intuition to Insight: Leveraging AI to Forecast New Product Success." IEEE Engineering Management Review, Early Access.
4. "Agentic AI: A Comprehensive Survey of Architectures, Applications, and Future Directions." Artificial Intelligence Review, Springer Nature (2025).
5. "LLM Agents: A Survey of Architectures & Designs (2022-2026)." https://llm-agents-survey.github.io/
6. "Agentic Large Language Models, a Survey." arXiv:2503.23037 (2025).
7. Kaesberg, L. et al. (2025). "Voting or Consensus? Decision-Making in Multi-Agent Debate." ACL Findings 2025.
8. "Multi-LLM-Agents Debate: Performance, Efficiency, and Scaling Challenges." ICLR Blogposts 2025.
9. "Retrieval Augmented Generation Evaluation in the Era of Large Language Models: A Comprehensive Survey." arXiv:2504.14891 (2025).
10. "Graph Retrieval-Augmented Generation: A Survey." ACM Transactions on Information Systems (2025).
11. "Adaptive Data Flywheel: Applying MAPE Control Loops to AI Agent Improvement." arXiv:2510.27051.
12. Anthropic (2025). "Building Agents with the Claude Agent SDK." https://www.anthropic.com/engineering/building-agents-with-the-claude-agent-sdk
13. Anthropic (2024). "Introducing the Model Context Protocol." https://www.anthropic.com/news/model-context-protocol
14. Anthropic (2025). "Introducing Advanced Tool Use on the Claude Developer Platform." https://www.anthropic.com/engineering/advanced-tool-use
15. LangChain (2026). "State of AI Agents Report."

---

## Related Reports

- [05 — AI in NPD](05-ai-in-npd.md) — AI-PRISM validation, RAPID adoption process, 10-run reliability method that this report proposes evolving into multi-agent scoring
- [19 — Cooper Publications 2024-2026](19-cooper-publications-2024-2026.md) — Complete Cooper publication inventory including Stage-Gate Agentic; PRISM model stability confirmed
- [21 — Portfolio Optimization Algorithms](21-portfolio-optimization-algorithms.md) — ILP, NSGA-II, Bayesian updating algorithms that agentic portfolio agents would call as tools
- [01 — PRISM Scoring Model](01-prism-scoring-model.md) — The 7-criterion, 20-sub-factor model that multi-agent scoring would evaluate
- [14 — Ps Reconstruction](14-ps-reconstruction.md) — The Ps lookup table that the data flywheel would refine with outcome data
- [13 — UI/UX Patterns](13-ui-ux-patterns.md) — Decision-support dashboard patterns relevant to surfacing agentic recommendations
- [23 — Competitive Landscape](23-competitive-landscape-2025-2026.md) — No competitor has built agentic NPD portfolio management yet
