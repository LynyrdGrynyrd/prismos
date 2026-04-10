# Software Readiness Levels (SRL) and Adapted TRL for Software

- **Authors**: Various — NASA (software TRL adaptation), IEEE (software maturity models), Kujala & Kauppinen (SRL framework)
- **Date**: NASA software TRL adaptation circa 2005; ongoing refinement through 2025
- **Source**: NASA NPR 7150.2 (Software Engineering Requirements), IEEE Std 12207, Olechowski et al. (2020) "Technology readiness levels: Shortcomings and improvement opportunities"
- **URL**: https://ntrs.nasa.gov/

## Summary

Standard TRL was designed for hardware systems. Software presents unique challenges: there is no physical "breadboard" or "operational environment" in the same sense, software can be rapidly iterated, and the distinction between prototype and production is blurry. Multiple organizations have proposed Software Readiness Levels or adapted TRL definitions for software.

## NASA Software TRL Adaptation

NASA adapted TRL definitions for software in NPR 7150.2:

| TRL | Hardware Equivalent | Software Adaptation |
|-----|-------------------|-------------------|
| 1 | Basic principles observed | Basic scientific algorithms identified; mathematical formulation |
| 2 | Concept formulated | Software concept/architecture defined; requirements identified |
| 3 | Proof of concept | Critical software functions demonstrated analytically or with representative data |
| 4 | Lab validation | Software modules validated with synthetic/simulated data |
| 5 | Relevant environment | Software validated with realistic data in a simulated environment |
| 6 | Prototype in relevant env | Software demonstrated in relevant end-to-end environment |
| 7 | Operational env demo | Software demonstrated in operational environment (beta release) |
| 8 | Qualified through test | Software fully integrated, tested, qualified for operations |
| 9 | Proven in operations | Software deployed and proven in sustained operational use |

## Software-Specific Challenges with TRL

1. **Rapid iteration**: Software can cycle from TRL 3 to TRL 7 in weeks; TRL was designed for multi-year hardware programs
2. **No "breadboard"**: The lab→relevant→operational environment axis does not map cleanly to software development
3. **Integration complexity**: Modern software depends on complex dependency trees; a component at TRL 8 can regress when a dependency changes
4. **Agile incompatibility**: TRL's sequential progression conflicts with iterative/agile development where features at different TRLs coexist
5. **Open-source ambiguity**: Open-source libraries may be at TRL 9 for one use case but TRL 3 for another

## Alternative: Software Capability Maturity

Some organizations use CMMI or similar process maturity models instead of TRL for software, arguing that software maturity is better assessed at the organizational/process level than the artifact level.

## Relevance to PrismOS

PrismOS serves both hardware and software NPD. The `trl` field on the Project model uses the generic 1-9 scale, but UI labels and tooltip descriptions should acknowledge that software projects interpret TRL differently. The methodology hub could display parallel hardware/software TRL definitions.
