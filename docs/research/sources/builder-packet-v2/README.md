# Builder packet v2.2 (2026-12-15)

The owner's research agent wrote this packet for the PrismOS build: a check of the app against Cooper's corpus, a reconstruction of the PRISM score-to-Ps conversion, and a recovery of Cooper's NewProd models (1981, 1985, 1992). Version 2.2 applies its verification of the builder's 28 correction notes (`ERRATA-verification.md`: 22 right, 6 partly right, none wrong). Report 32 (`../../32-builder-packet-v2.md`) says what PrismOS takes from it.

## What is here

| File | What it is |
|-|-|
| `ERRATA-verification.md` | Item-by-item verification of the builder's 28 notes, with the correction text applied to the packet |
| `02-literature/coscientist-crosscheck.md` | Cross-check 1: an outside AI review of the literature pass, checked against the sources |
| `02-literature/coscientist-followups-crosscheck.md` | Cross-check 2: the two follow-up reports below, checked against primary sources |
| `02-literature/coscientist-followup-score-to-probability.md` | Follow-up report on turning scores into calibrated probabilities (S2P), with a header listing its known errors |
| `02-literature/coscientist-followup-chemical-base-rates.md` | Follow-up report on base rates for chemicals and materials (CHEM), with a header listing its known errors |
| `02-literature/DOI-CORRECTIONS.md` | DOI and citation corrections to the literature pass |
| `03-ps-reconstruction/REVERSE-ENGINEERING-PLAN.md` | Plan and results for reconstructing the PRISM Ps conversion |
| `03-ps-reconstruction/ps-datapoints.csv` | Every published PRISM score and Ps pair, with sources (RW's Environmental Factors score is 9, as corrected) |
| `04-newprod/CENSUS.md` | Census of the NewProd literature and what each source holds |
| `04-newprod/ARTEFACTS.md` | The NewProd questionnaires, factor equations, conversion and worked cases, read from the papers |
| `04-newprod/REPLICATIONS-AND-FEASIBILITY.md` | Replications of NewProd and what a rebuild can and cannot reproduce |

## Changed on ingest

- Local paths, the owner's name, their storage locations and their file ids are removed. Where a sentence said where a copy was held, it now says "owner's copy, not in this repository".
- `04-newprod/ARTEFACTS.md` §7 described private spreadsheets and §9 listed the local files: both are replaced by a one-line note, and the numbering is kept.
- The S2P and CHEM reports carry a header listing their known errors, from cross-check 2 and the errata.

## Left out

The PDFs (listed in `../pdfs/INVENTORY.md`), the page crops, the owner's earlier attempts and the search log that names them, the original outside AI review, the UX review of the deployed app, and the handoff prompt and README. The packet's copies of the Cooper registry and the literature pass are not copied again: their verified corrections are applied to `../cooper-equation-registry/` and `../literature-pass-2026-12/`.
