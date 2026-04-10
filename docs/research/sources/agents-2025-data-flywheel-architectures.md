# Data Flywheel Architectures for AI Systems (2025-2026)

- **Sources**: Multiple articles and papers
- **Date**: 2025-2026
- **Key URLs**:
  - https://arxiv.org/abs/2510.27051 — "Adaptive Data Flywheel: Applying MAPE Control Loops to AI Agent Improvement"
  - https://www.nvidia.com/en-us/glossary/data-flywheel/
  - https://mrmaheshrajput.medium.com/the-data-flywheel-why-ai-products-live-or-die-by-user-feedback-4ae7aab32d4d

## Core Data Flywheel Loop

1. **Build**: Deploy AI product/feature
2. **Collect**: Gather user feedback (explicit: ratings, corrections; implicit: accepts, rejects, edits)
3. **Improve**: Use feedback to refine models (fine-tuning, prompt optimization, RAG updates)
4. **Attract**: Better performance draws more users, generating more feedback
5. **Repeat**: Each cycle produces a more competent model

## MAPE Control Loop Pattern (NVIDIA NVInfo AI, 2025)

Monitor → Analyze → Plan → Execute applied to RAG pipelines:
- **Monitor**: Track retrieval quality, generation accuracy, user satisfaction
- **Analyze**: Identify failure modes, data gaps, retrieval misses
- **Plan**: Determine corrective actions (new documents, prompt changes, index updates)
- **Execute**: Deploy improvements, measure impact

This closed-loop system serves 30,000+ employees and continuously improves.

## Key Design Principles

1. **Capture both explicit and implicit signals** — corrections are more valuable than ratings
2. **Quality filters prevent garbage-in-garbage-out** — not all feedback is useful
3. **Avoid sycophancy traps** — optimizing for user satisfaction can lead to telling users what they want to hear (OpenAI GPT-4o rollback, April 2025)
4. **Feedback loops need damping** — prevent runaway positive feedback from amplifying biases
5. **Cold start problem** — initial data must come from experts or synthetic generation

## Real-World Examples

- GitHub Copilot: Every accept/reject of code suggestion is a training signal
- RunLLM (Feb 2026): Multi-hypothesis incident diagnosis where irrelevant data streams are pruned automatically
- Arena Learning (Microsoft): Simulated chatbot arena for post-training data flywheel

## Relevance to PrismOS

- Every gate decision (Go/Kill/Hold) paired with a PRISM score creates a labeled training sample
- At 2K tests/year, PrismOS accumulates ~2,000 labeled decision outcomes annually
- Post-launch value realization data (projected vs actual) provides ground truth for Ps calibration
- User edits to AI-generated PRISM scores are high-value implicit feedback signals
- The Ps lookup table could be continuously refined as outcome data accumulates
- Cold start: seed with Cooper's published calibration data (16 points already in DEFAULT_PS_MODEL)
