# LLM Agent Architectures: Survey of Approaches (2022-2026)

- **Sources**: Multiple surveys and papers
- **Date**: 2024-2026
- **Key URLs**:
  - https://llm-agents-survey.github.io/ — LLM Agents: A Survey (2022-2026)
  - https://arxiv.org/abs/2503.23037 — Agentic Large Language Models survey (2025)
  - https://link.springer.com/article/10.1007/s10462-025-11422-4 — Agentic AI comprehensive survey (2025)

## Taxonomy of Agent Architectures

The field organizes into four fundamental categories:

1. **Reasoning-enhanced agents** — chain-of-thought, tree-structured deliberation (e.g., ReAct, Tree-of-Thoughts)
2. **Tool-augmented agents** — extend LLM capabilities via external APIs and knowledge bases (e.g., Toolformer, HuggingGPT)
3. **Multi-agent systems** — collaborative problem-solving through inter-agent communication (e.g., CrewAI, AutoGen)
4. **Memory-augmented agents** — persistent context across interactions (e.g., MemGPT)

## Paradigm Shift: Pipeline to Model-Native

Two paradigms coexist:
- **Pipeline-based**: Planning, tool use, and memory orchestrated by external logic (LangGraph, CrewAI)
- **Model-native**: Capabilities internalized within model parameters (emerging 2025-2026)

## ReAct Pattern

ReAct (Reason + Act) is a prompting strategy that interleaves chain-of-thought reasoning with tool actions. The agent thinks about what to do, executes an action, observes the result, then reasons again. This is the foundational pattern for most current agent frameworks.

## Key Architectural Trends (2024-2026)

- Explicit planning components in agent architectures (2024-2025)
- Hierarchical agent trees for long-horizon task planning (ReAcTree, 2025)
- Coding agents as practical breakthrough (SWE-agent, Devin)
- Model Context Protocol (MCP) as standard tool integration layer
- o1/o3-style reasoning models creating new agent capabilities

## Relevance to PrismOS

- ReAct pattern maps directly to gate review preparation (reason about project data, retrieve documents, synthesize evaluation)
- Tool-augmented agents can call PRISM scoring, ECV calculation, and portfolio optimization as tools
- Multi-agent debate can implement the existing AI-PRISM cross-model validation pattern
- Memory augmentation enables agents to learn from historical gate decisions
