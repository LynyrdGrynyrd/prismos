# Multi-Agent Debate and Consensus Mechanisms for AI Decision Support

- **Sources**: Multiple papers and articles
- **Date**: 2025
- **Key URLs**:
  - https://arxiv.org/abs/2502.19130 — "Voting or Consensus? Decision-Making in Multi-Agent Debate" (ACL Findings 2025)
  - https://d2jud02ci9yv69.cloudfront.net/2025-04-28-mad-159/blog/mad/ — Multi-LLM-Agents Debate (ICLR 2025)
  - https://medium.com/@edoardo.schepis/patterns-for-democratic-multi-agent-ai-debate-based-consensus-part-1-8ef80557ff8a

## Decision Protocols: Voting vs. Consensus

Research systematically compared two approaches (ACL Findings 2025):
- **Voting** improves performance by 13.2% on reasoning tasks
- **Consensus** improves performance by 2.8% on knowledge tasks
- Recommendation: match protocol to task type

## Key Design Principles for Multi-Agent Debate

1. Deploy best-available LLMs to maximize intrinsic reasoning strength
2. Use balanced heterogeneous teams — some diversity, avoid extremes
3. Limit debate depth to one pass unless stability demands more
4. Hide confidences by default to prevent over-confidence cascades
5. Require explicit agree/disagree with justification

## Consensus Dynamics

- Majority opinion strongly suppresses independent correction
- Weak agents rarely overturn initial majorities unless exposed to high-validity arguments
- Teams with moderate diversity (without very weak or over-confident agents) show consistent accuracy gains
- Scaling challenges: performance gains diminish beyond 3-5 agents for most tasks

## Relevance to PrismOS

- AI-PRISM's cross-model validation (Perplexity Pro vs DeepSeek, R²=96.8%) is already a 2-agent debate
- Multi-agent debate could replace the 10-run method with structured deliberation between diverse models
- Voting protocol best for PRISM factor scoring (reasoning task); consensus for overall project assessment (knowledge task)
- Debate transcripts provide natural explainability for gate reviewers
- The "Debate Zone" feature in PrismOS UI already supports this pattern conceptually
