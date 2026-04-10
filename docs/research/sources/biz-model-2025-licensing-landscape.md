# Open-Source Licensing Landscape 2025-2026

> **Source type:** Industry analysis | **Retrieved:** 2026-04-10
> **URLs:** https://dev.to/juanisidoro/open-source-licenses-which-one-should-you-pick-mit-gpl-apache-agpl-and-more-2026-guide-p90, https://www.goodwinlaw.com/en/insights/publications/2024/09/insights-practices-moving-away-from-open-source-trends-in-licensing, https://www.elastic.co/blog/elasticsearch-is-open-source-again

## License Comparison for Enterprise OSS Tools

| License | OSI-Approved | Cloud Protection | Community Trust | Notable Users |
|---------|-------------|-----------------|----------------|---------------|
| MIT | Yes | None — anyone can host | Highest | PostHog, React |
| Apache 2.0 | Yes | None — patent grant | High | Kubernetes, Kafka |
| GPLv3 | Yes | Weak — no network clause | Medium-High | EspoCRM, WordPress |
| AGPLv3 | Yes | Strong — network use triggers copyleft | Medium | Cal.com, Plausible, Twenty, GitLab |
| BSL 1.1 | No | Strong — time-delayed open source | Low-Medium | MariaDB, Sentry, CockroachDB |
| SSPL | No | Strongest — service use triggers copyleft | Low | MongoDB (later added AGPL) |
| Elastic License 2.0 | No | Strong — no managed service offering | Low-Medium | Elasticsearch (later added AGPL) |
| Sustainable Use | No | Moderate — no commercial hosting | Low | n8n |

## Key Industry Trends (2025-2026)

1. **Return to AGPL**: MongoDB, Elastic, and Redis all returned to OSI-recognized licenses (AGPL) after experimenting with restrictive licenses. Community trust matters more long-term.
2. **BSL as middle ground**: BSL gives commercial exclusivity for a window (typically 3-4 years), then converts to open source. Used by Sentry, CockroachDB, MariaDB.
3. **"Open core" with AGPL base**: Cal.com, GitLab, and others use AGPL for the core with a commercial "/ee" directory. This is the emerging best practice.
4. **Cloud strip-mining declining**: AWS, Azure, and GCP now prefer partnerships over hosting competing services. The threat is real but diminishing.
5. **Fair-code controversy**: n8n's "fair-code" approach is source-available but not open source — risks community backlash.

## Recommendation for PrismOS

AGPL v3 is the recommended license for PrismOS based on:
- OSI-approved (true open source credibility)
- Network copyleft prevents cloud strip-mining
- Industry trend moving back toward AGPL
- Compatible with enterprise adoption (GitLab at $1B ARR proves this)
- Allows open-core model with commercial "/ee" directory
