# Seed Data Map — PIC Dashboard → InnovationOS

> Source: `C:/Users/jswanson/OneDrive - NeoGraf Solutions, LLC/01_Projects/_Consulting/__Resume/Submitted/2026-02_GAC_DirInnovation/pic-portfolio-dashboard/src/data.ts`

## Project Categories (18 total)

### Tech Hub Projects (5): TH-001 through TH-005
| Source field | Type | Maps to |
|-|-|-|
| `projectId` | string | `id` |
| `projectName` | string | `name` |
| `partnerName` | string | `partnerName` + create Partner entity |
| `fundingAmount` | number | `fundingAmount` |
| `tier` | "Established-company" \| "Startup/Synthe6" | `tier` |
| `status` | "active" | `status` → 'active' |
| `stageGate` | "execution" | `stageId` (map to StageTemplate) |
| `sector` | "mobility" \| "industrial-materials" \| "energy" \| "healthcare" | `sector` |
| `description` | string | `description` |

### Innovation Projects Round 2 (7): IP-R2-001 through IP-R2-007
| Source field | Type | Maps to |
|-|-|-|
| `projectId` | string | `id` |
| `projectName` | string | `name` |
| `partnerName` | string | `partnerName` |
| `tier` | "Startup/Synthe6" \| "University-linked" \| "Established-company" \| "Synthomer-linked" | `tier` |
| `status` | "active" | `status` |
| `stageGate` | "development" \| "research" | `stageId` |
| `round` | 2 | metadata (store as comment or tag) |
| `sector` | string | `sector` |
| `description` | string | `description` |
| `synthe6` | boolean (optional) | tag or project type flag |

### Innovation Projects Round 1 (6 stubs): IP-R1-001 through IP-R1-006
Same shape as Round 2 but **incomplete data** — descriptions blank, sectors may be "unknown". Seed with placeholder values.

### Synthe6 Startups (8): S6-001 through S6-008
| Source field | Type | Maps to |
|-|-|-|
| `projectId` | string | `id` |
| `projectName` | string | `name` |
| `founderName` | string | `projectLead` |
| `sector` | string | `sector` |
| `technology` | string | append to `description` |
| `stage` | "accelerator" \| "accelerator+innovation-project" \| etc. | `stageId` (use Startup/Accelerator template) |
| `fundingReceived` | 45000 (all) | `fundingAmount` |
| `additionalInnovationFunding` | boolean | metadata |
| `techHubFunding` | number (optional) | additional funding note |

## Portfolio Config

### Funding Sources (3 items)
```
{ id, name, totalAmount, matchAmount, awardDate (ISO), source ("federal"/"state"), status ("active-disbursing"/"active") }
```
Maps directly to `FundingSource` — all fields align.

### Infrastructure (1 item)
```
{ projectId, projectName, location, fundingAmount, status, constructionStart ("Q2 2026"),
  operationsStart (year), specs: { squareFootage, processBays, bayTypes[], maxReactorVolume,
  batchScale, highBayHeight }, manager }
```
Maps to `InfrastructureItem` in PortfolioConfig.

### Performance Targets
```
{ deadline: "2031", metrics: { jobsCreated, jobsCreatedTechHub, workersTrainedSTEM,
  researchFundingAttracted, economicImpactAdded, totalEconomicImpactTechHub,
  privateInvestmentTarget, workforcePlacements, workforceEnrollments } }
```
Maps directly to `PerformanceTargets`. 9 KPI metrics.

### Governance
```
leadershipCommittee: { established (date), coChairs[], viceChair }
advisoryCouncil: { established (date), memberCount }
operationalStaff: { name, title }
```
Maps to `GovernanceStructure`.

### Risk Register (6 items)
```
{ id, risk (description), likelihood (1-4), impact (1-4), category, mitigation, owner, status }
```
Maps to `RiskRegisterEntry`. Note: source uses `risk` field, InnovationOS uses `description`.

### Timeline Milestones (12 items)
```
{ date (YYYY-MM), label, status ("complete"/"in-progress"/"planned"), category }
```
Maps to `TimelineMilestone`.

### Quarterly Snapshots (3 items)
```
{ quarter, label, totalFunding, activeProjects, synthe6Startups }
```
Seed data for `QuarterlySnapshot` — will need enrichment for full ADR-023 schema.

### Partners (64 total)
- `partnerEcosystem[]` (16): `{ name, type, engagement, projects (count), scope }` → `Partner` entities
- `investingPartners[]` (41): `{ name, url, logo }` → `InvestingPartner` entities
- `cornerstonePartners[]` (7): `{ name, url, logo }` → `Partner` with type='cornerstone'

## Transformation Notes

1. **Stage mapping:** Source `stageGate` values map to PIC Default template stages. Synthe6 projects use Startup/Accelerator template.
2. **Empty arrays:** Source projects have no `risks[]`, `milestones[]`, `tasks[]`, `evaluations[]`, `auditLog[]`, `comments[]` — seed as empty arrays.
3. **Missing dates:** Source has no `startDate`, `targetCompletionDate`, `createdAt`, `updatedAt` — generate reasonable defaults.
4. **Round 1 stubs:** 6 projects with minimal data. Seed with status='active', stage='research', empty descriptions.
5. **Risk register scale:** Source uses 1-4 for likelihood/impact. InnovationOS schema uses 1-5. Either remap or accept 1-4 range.
6. **Partner dedup:** Some names appear in both `partnerEcosystem` and `investingPartners`/`cornerstonePartners`. Deduplicate by name.
