# Retrieval-Augmented Generation for Domain-Specific Scoring (2025-2026)

- **Sources**: Multiple surveys and evaluations
- **Date**: 2025-2026
- **Key URLs**:
  - https://arxiv.org/abs/2504.14891 — RAG Evaluation survey (2025)
  - https://link.springer.com/article/10.1007/s12599-025-00945-3 — RAG in BISE (2025)
  - https://dl.acm.org/doi/10.1145/3777378 — Graph RAG survey (2025)

## RAG Architecture Evolution

Three generations of RAG:
1. **Naive RAG**: Simple retrieve-then-generate pipeline
2. **Advanced RAG**: Pre-retrieval optimization, hybrid search, re-ranking
3. **Modular RAG**: Composable retrieval/generation modules, agentic retrieval (2025-2026)

## Domain-Specific Evaluation Challenge

Generic relevance scores cannot assess domain-specific correctness. Critical gap: most platforms handle basic metrics well, but domain-specific context quality is where evaluation fails. Solutions emerging in 2025-2026 let domain experts define quality criteria and deploy them as automated evaluations.

## Key Evaluation Metrics (RAG Triad)

1. **Answer relevancy**: Does the answer address the question?
2. **Faithfulness**: Is the answer grounded in retrieved context?
3. **Contextual relevancy**: Are the retrieved passages relevant?
4. **Contextual recall**: Were all relevant passages retrieved?
5. **Contextual precision**: What fraction of retrieved passages were relevant?

## Graph RAG

Knowledge graph-augmented RAG showing promise for structured domain knowledge:
- Entities and relationships explicitly modeled
- Multi-hop reasoning across connected facts
- Better for questions requiring synthesis across multiple documents

## Relevance to PrismOS

- PRISM scoring requires RAG over project-specific data: business case documents, market research, technical reports
- Domain-specific evaluation: PrismOS needs custom metrics — did the RAG pipeline retrieve the right project documents, market data, and competitive intelligence for each PRISM factor?
- Graph RAG could model project relationships, technology dependencies, and market connections
- The Source Quality Rating Framework (Cooper, 2026 "Moneyball") maps to RAG faithfulness metrics
- Agentic RAG: agents decide what to retrieve based on which PRISM factor they are scoring
- Historical gate decisions + outcomes form a natural knowledge base for RAG-grounded scoring
