# Human-in-the-Loop Patterns for AI Agents (2025-2026)

- **Sources**: Multiple articles and frameworks
- **Date**: 2025-2026
- **Key URLs**:
  - https://www.elementum.ai/blog/human-in-the-loop-agentic-ai
  - https://myengineeringpath.dev/genai-engineer/human-in-the-loop/
  - https://onereach.ai/blog/human-in-the-loop-agentic-ai-systems/

## Three Levels of Human Oversight

1. **Human-in-the-Loop (HITL)**: Human must actively approve key decisions. Required for high-stakes, irreversible actions.
2. **Human-on-the-Loop (HOTL)**: Agent operates autonomously; human monitors and intervenes when needed. Suited for moderate-risk, high-frequency tasks.
3. **Human-out-of-the-Loop (HOOL)**: Fully autonomous. Only for low-stakes, reversible, high-confidence actions.

## Calibrated Autonomy Pattern

The dominant 2025-2026 architecture grants autonomy based on:
- **Confidence level**: High-confidence actions proceed; low-confidence routes to human
- **Reversibility**: Irreversible actions require human approval
- **Stakes**: Financial impact, reputational risk determine oversight level
- **Track record**: As agents prove reliable, approval requirements relax

## Risk-Based Decision Framework

| Action Type | Risk Level | Oversight |
|-|-|-|
| Data gathering, report drafting | Low | HOOL or HOTL |
| Score recommendations, analysis | Medium | HOTL |
| Go/Kill/Hold gate decisions | High | HITL (mandatory) |
| Budget allocation, resource commitment | High | HITL (mandatory) |

## Regulatory Context

- EU AI Act: High-risk system requirements mandate human oversight
- California SB-833 (July 2026): State-level AI oversight requirements
- Organizations must document oversight architecture for compliance

## Relevance to PrismOS

- Gate decisions (Go/Kill/Hold) must remain HITL — Cooper explicitly states this
- PRISM score generation can be HOTL — agent scores, human reviews
- Business case assembly can be HOOL — fully automated with human review at gate
- PrismOS should implement a "confidence threshold" for routing: scores with std dev > 10% route to mandatory human review
- The 10-run reliability method already provides a natural confidence signal for calibrated autonomy
