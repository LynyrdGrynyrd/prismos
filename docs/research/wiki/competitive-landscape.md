# Competitive Landscape

> Synthesized from Reports 12, 23. Last updated: 2026-04-10.

## Summary

The innovation management software market is growing at 10-17% CAGR toward $5-7B by 2030. Significant consolidation has occurred (5+ acquisitions in 18 months), raising prices and creating lock-in. AI features are now table stakes but Gartner warns about "agent washing." PrismOS is uniquely positioned as the only free, open-source, Cooper-framework-specific platform with financial modeling depth (ECV, FPOM, Monte Carlo) that enterprise tools charge $20K-$200K/year to provide. The highest threat is Stage-Gate International's own NPD software.

## Key Facts

- **Market size**: $3B+ in 2025, expected $5-7B by 2030
- **Growth**: 10-17% CAGR; Asia-Pacific fastest at 23%
- **Consolidation**: Wellspring acquired Sopheon, HYPE acquired Planbox, Collaboration.AI acquired innosabi, ITONICS acquired Braineet, Wazoku acquired Idea Drop
- **PrismOS is the ONLY free, full-featured Cooper-framework tool** in the market
- **Stage-Gate International now offers its own NPD software** -- highest competitive threat
- **No competitor offers FPOM + Monte Carlo + gate-specific ECV** in one package
- **0% of firms** use AI for go/no-go decisions (Cooper 2024) -- massive adoption opportunity
- **Enterprise pricing**: $20K-$200K+/year for portfolio management competitors

## Details

### Key Competitors

**Wellspring/Accolade** (Threat: Medium-High)
- Completed Wellspring + Sopheon rebrand (Feb 2025)
- "InnovationOps" positioning; AI-powered portfolio optimization
- Closest competitor on portfolio management depth
- Enterprise-only: estimated $50K-$200K+/year
- Gartner Peer Insights: 4.5/5

**ITONICS** (Threat: Medium)
- IONX 2025 release; ITONICS Prism AI layer; acquired Braineet
- Named in 2025 Gartner Market Guide (1 of 10 vendors)
- Broader than PrismOS (trends, scouting, portfolio) but weaker on NPD-specific scoring
- "Prism" naming overlap remains a concern
- Pricing: $200+/month starting, Prism AI is a paid add-on

**Stage-Gate International** (Threat: HIGH)
- Cooper's own company now offers cloud-based NPD software
- Pre-configured with Stage-Gate Navigator content
- Modular: portfolio, process, project, resource, financial management
- No public pricing
- PrismOS must clearly distinguish "published Cooper frameworks" from proprietary IP

**HYPE Innovation** (Threat: Medium)
- Absorbed Planbox, Viima, INNOSPOT, HLP
- Building comprehensive platform through acquisition
- Enterprise starting ~$50K/year; HYPE Boards as lower-cost entry

**Brightidea** (Threat: Low-Medium)
- BIC 5 platform upgrade; AI brainstorming, whiteboard, mobile app
- Strong on ideation/hackathons; weak on portfolio scoring
- ~$59/month basic; $20K-$50K/year enterprise

**New entrants to watch**: Collaboration.AI (agentic AI, acquired innosabi), Traction Technology (built on Claude + RAG), Qmarkets (AI agents for portfolio analysis), Planisware (PSO for resource allocation).

### Feature Comparison (PrismOS Differentiators)

Features PrismOS has that no competitor offers:
- PRISM scoring (7 criteria, 20 sub-factors with published Cooper weights)
- Gate-specific ECV (5 formulas)
- Fuzzy Pay-Off real option valuation
- Monte Carlo ECV simulation
- All features free and open-source (MIT license)
- Self-hosted with zero-infrastructure mode (localStorage)

Features competitors have that PrismOS lacks:
- Resource management/planning (Accolade, Stage-Gate Intl, Planisware)
- SSO/SAML authentication (all enterprise competitors)
- Roadmapping (ITONICS, Stage-Gate Intl)
- Trend/technology scouting (ITONICS, HYPE, Traction)
- Crowdsourcing at scale (IdeaScale, Planview, Brightidea, HYPE)
- Multi-language support (most competitors: 11+ languages)
- Real-time collaboration (most modern platforms)
- API/webhooks (ITONICS Pro+, Qmarkets, Accolade)

### Pricing Landscape

| Vendor | Entry Point | Enterprise | Free Option |
|--------|-------------|------------|-------------|
| **PrismOS** | **$0 (full features)** | **$0 (self-hosted)** | **Yes** |
| IdeaScale | Free (50 users, ideation only) | $35K-$65K/yr | Limited |
| Brightidea | ~$59/mo | $20K-$50K/yr | No |
| ITONICS | ~$200+/mo | Custom | No |
| HYPE | Free trial (Boards) | $50K+/yr | Trial only |
| Wellspring/Accolade | N/A | $50K-$200K+/yr | No |
| Stage-Gate Intl | Unknown | Unknown | No |

### Framework Gaps (Report 12)

Frameworks not yet implemented in PrismOS that would strengthen positioning:
- **Design Thinking** phase tracking (front-end to Stage-Gate)
- **Jobs-to-Be-Done / ODI** as PRISM Criterion 5 input
- **Lean Startup** sprint hypothesis log within Agile-Stage-Gate
- **TRL (Technology Readiness Levels)** as project field (shipped)
- **Real-Win-Worth screen** as methodology hub reference
- **Innovation Ambition Matrix** (Nagji & Tuff) as methodology hub content
- **ISO 56001** certification support (potential first-mover differentiator)

### Market Trends

1. **Consolidation accelerating**: Fewer vendors, higher prices, more lock-in
2. **AI is table stakes but immature**: Gartner warns about "agent washing"
3. **Platform scope expanding**: Gartner expects demand-sensing through value-realization coverage
4. **Self-hosted is differentiating**: Data sovereignty concerns growing
5. **Asia-Pacific fastest-growing**: 23% CAGR through 2030

### Threats and Mitigations

| Threat | Severity | Mitigation |
|--------|----------|------------|
| Stage-Gate Intl software | HIGH | Distinguish "published frameworks" vs proprietary IP; seek Cooper endorsement |
| Market consolidation | Medium | Position as escape valve from lock-in; emphasize open source |
| AI expectations | Medium | Deepen LLM integration beyond current AI-PRISM workflow |
| Enterprise requirements gap | Medium | Phase 4-5: SSO, audit trails, role-based permissions |
| "Open source = not enterprise-ready" | Medium | Security audit, compliance guides, self-hosting documentation |
| Cooper IP confusion | Medium | Never imply official endorsement; maintain Ps disclaimer |
| Feature sprawl temptation | Medium | Moat is Cooper-framework depth, not breadth |

## PrismOS Implementation Status

| Feature | Status | Notes |
|---------|--------|-------|
| Cooper PRISM scoring | Shipped | Only free implementation |
| Gate-specific ECV | Shipped | Only free implementation |
| FPOM + Monte Carlo | Shipped | Unique in market |
| Self-hosted option | Shipped | Docker + Caddy |
| Zero-infrastructure mode | Shipped | localStorage, no backend |
| LLM-native portfolio analysis | Not built | Opportunity to leapfrog competitors |
| Resource management | Not built | Gap vs. Accolade, Stage-Gate Intl |
| SSO/SAML | Not built | Required for enterprise |
| API/webhooks | Not built | Required for ecosystem integration |
| Multi-language support | Not built | Most competitors have 11+ languages |
| Roadmapping view | Not built | Gantt-style timeline by arena |
| Real-time collaboration | Not built | Group scoring is async currently |

## Sources

- [Report 12: Framework Gap Analysis](../12-framework-gap-analysis.md)
- [Report 23: Competitive Landscape 2025-2026](../23-competitive-landscape-2025-2026.md)
