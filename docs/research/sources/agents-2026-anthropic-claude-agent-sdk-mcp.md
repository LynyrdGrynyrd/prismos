# Anthropic Claude Agent SDK and Model Context Protocol (2025-2026)

- **Sources**: Anthropic documentation and engineering blog
- **Date**: 2024-2026
- **Key URLs**:
  - https://www.anthropic.com/engineering/building-agents-with-the-claude-agent-sdk
  - https://www.anthropic.com/engineering/advanced-tool-use
  - https://www.anthropic.com/news/model-context-protocol
  - https://platform.claude.com/docs/en/agent-sdk/mcp

## Model Context Protocol (MCP)

- Open standard released November 2024, enabling secure two-way connections between data sources and AI tools
- By late 2025, adopted by OpenAI, Google DeepMind, Microsoft, and thousands of developers
- December 2025: Donated to Agentic AI Foundation (AAIF) under Linux Foundation
- November 2025 spec updates: async operations, statelessness, server identity, community registry

## Claude Agent SDK

- Provides standardized integrations to external services
- Handles authentication and API calls automatically
- Connects agents to tools like Slack, GitHub, Google Drive, Asana without custom code
- MCP tools become first-class citizens in agent workflows

## Advanced Tool Use Features

- **Tool Search Tool**: Discovers tools on-demand, reducing token usage by 85% (191,300 tokens saved)
- **Structured output**: JSON mode for reliable tool call parsing
- **Parallel tool calls**: Multiple independent actions in a single turn
- **Tool result caching**: Reduces redundant API calls

## Industry Adoption Timeline

| Date | Event |
|-|-|
| Nov 2024 | Anthropic releases MCP with Python and TypeScript SDKs |
| Mar 2025 | OpenAI adopts MCP in Agents SDK, Responses API, ChatGPT desktop |
| Apr 2025 | Google DeepMind confirms MCP support in Gemini |
| Nov 2025 | Major spec update: async, statelessness, server identity, registry |
| Dec 2025 | MCP donated to AAIF under Linux Foundation |
| 2026 | Multi-agent collaboration becoming standard; multi-agent via MCP |

## Relevance to PrismOS

- PrismOS could expose PRISM scoring, ECV calculation, and portfolio optimization as MCP tools
- Any MCP-compatible agent (Claude, GPT, Gemini) could call PrismOS tools natively
- Claude Agent SDK provides the production framework for building PrismOS agentic features
- Tool Search pattern relevant: PrismOS has many scoring tools; agents discover the right one per task
- MCP's standardization means PrismOS integrations work across model providers, avoiding vendor lock-in
