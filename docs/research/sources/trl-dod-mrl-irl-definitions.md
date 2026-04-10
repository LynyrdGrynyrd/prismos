# DoD/DARPA TRL, Manufacturing Readiness Levels (MRL), and Integration Readiness Levels (IRL)

- **Authors**: US Department of Defense, Defense Acquisition University
- **Date**: DoD TRL policy formalized 2001; MRL formalized 2005; IRL introduced 2008
- **Source**: DoD 5000.02 (Defense Acquisition System), MRL Deskbook (OSD Manufacturing Technology), Sauser et al. (2006) IRL definition
- **URL**: https://www.dau.edu/acquipedia-article/technology-readiness-levels

## Summary

The US Department of Defense (DoD) adopted NASA's TRL scale in 2001 as mandatory for all acquisition programs. Recognizing that TRL alone does not capture manufacturing or integration maturity, DoD developed two companion scales: Manufacturing Readiness Levels (MRL 1-10) and Integration Readiness Levels (IRL 1-9). Together, these three scales form a comprehensive maturity assessment framework used across all major defense acquisition programs.

## DoD TRL Definitions

DoD uses the same 9-level NASA scale with minor language adaptations for defense contexts:

- TRL assessments are **mandatory** at Milestone A, B, and C decision points
- TRL 6 is the minimum required for Milestone B (Engineering and Manufacturing Development entry)
- TRL 7+ is typically required for Milestone C (Production and Deployment)
- **Technology Readiness Assessment (TRA)** is a formal process conducted by independent review teams

## Manufacturing Readiness Levels (MRL)

MRL addresses the gap between proving a technology works (TRL) and proving it can be manufactured at scale:

| MRL | Definition | Parallel TRL |
|-----|-----------|-------------|
| 1 | Basic manufacturing implications identified | TRL 1 |
| 2 | Manufacturing concepts identified | TRL 2 |
| 3 | Manufacturing proof of concept developed | TRL 3 |
| 4 | Capability to produce in lab environment | TRL 4 |
| 5 | Capability to produce prototype components in production-relevant environment | TRL 5 |
| 6 | Capability to produce prototype system in production-relevant environment | TRL 6 |
| 7 | Capability to produce systems in production-representative environment | TRL 7 |
| 8 | Pilot line capability demonstrated; ready for low-rate initial production (LRIP) | TRL 8 |
| 9 | Low-rate production demonstrated; capability in place for full-rate production | TRL 8-9 |
| 10 | Full-rate production demonstrated and lean production practices in place | TRL 9 |

### Key MRL Concepts

- **MRL often lags TRL**: A technology may reach TRL 7 while manufacturing is still at MRL 4-5 — this is a major source of acquisition program cost overruns
- **MRL assessment is mandatory** at Milestone B and C for DoD acquisition category (ACAT) I and II programs
- **Manufacturing Readiness Assessment (MRA)** parallels TRA; conducted by manufacturing subject matter experts

## Integration Readiness Levels (IRL)

IRL measures the maturity of integrating one technology with another within a system:

| IRL | Definition |
|-----|-----------|
| 1 | Interface between technologies identified |
| 2 | Some level of specificity to characterize interaction between technologies |
| 3 | Compatibility of technologies verified through analysis or experiment |
| 4 | Sufficient detail in interface to allow integration |
| 5 | Integration of technologies partially demonstrated |
| 6 | Integration of technologies fully demonstrated |
| 7 | Integration tested at system level in relevant environment |
| 8 | Integration qualified in operational environment |
| 9 | Integration proven through successful mission operations |

### System Readiness Level (SRL)

Sauser et al. (2008) proposed that System Readiness Level = f(TRL, IRL) — a composite metric that considers both the maturity of individual technologies and their integration maturity. SRL is computed as a matrix product across all technology-to-technology integration pairs.

## DARPA-Specific Usage

DARPA programs typically span TRL 1-5, with transition partners (military services) responsible for TRL 6-9. DARPA uses:
- **Technology transition agreements** that specify TRL entry/exit criteria
- **Manufacturing feasibility assessments** at program milestones even for early-TRL work
- More flexible TRL assessment than formal DoD acquisition programs

## Relevance to PrismOS

MRL and IRL are critical for companies developing physical products (materials, hardware, aerospace). PrismOS could offer optional MRL/IRL tracking alongside TRL for technology-development track projects. The TRL-MRL gap is a well-documented risk factor that could enhance Technical Feasibility scoring.
