# NASA Technology Readiness Levels: Definition and Assessment

- **Authors**: NASA Office of the Chief Technologist
- **Date**: October 2012 (updated 2017)
- **Source**: NASA Systems Engineering Handbook (SP-2016-6105 Rev2), NASA TRL Calculator
- **URL**: https://www.nasa.gov/directives/nasa-research-and-technology-program-and-project-management-requirements

## Summary

NASA's Technology Readiness Level (TRL) scale is the original and most widely-adopted framework for assessing the maturity of a technology from basic research (TRL 1) through operational deployment (TRL 9). Developed by Stan Sadin in 1974 and formalized by John Mankins in 1995, TRL provides a common language for communicating technology maturity across disciplines and organizations.

## The 9-Level Scale

| TRL | Definition | Description |
|-----|-----------|-------------|
| 1 | Basic principles observed and reported | Lowest level; scientific research begins to be translated into applied R&D. Paper studies. |
| 2 | Technology concept and/or application formulated | Invention begins. Practical applications are identified but are speculative. No proof or detailed analysis to support assumptions. |
| 3 | Analytical and experimental critical function and/or characteristic proof of concept | Active R&D initiated. Includes analytical studies and laboratory-scale studies to validate predictions. |
| 4 | Component and/or breadboard validation in laboratory environment | Basic technological components integrated to establish that they work together. Fidelity is low compared to eventual system. |
| 5 | Component and/or breadboard validation in relevant environment | Fidelity of breadboard technology increases. Basic components are integrated with reasonably realistic supporting elements. |
| 6 | System/subsystem model or prototype demonstration in a relevant environment | Representative model or prototype tested in a relevant environment. Major step up in fidelity. |
| 7 | System prototype demonstration in an operational environment | Near or at scale of planned operational system, demonstrated in an operational environment. |
| 8 | Actual system completed and qualified through test and demonstration | Technology proven to work in final form and under expected conditions. Qualification testing complete. |
| 9 | Actual system proven through successful mission operations | Technology applied in its final form under mission conditions. Operational use. |

## Key Design Principles

- **Linear progression assumed**: TRL was designed for hardware-dominant systems; levels assume sequential maturation from lab to field
- **Environment fidelity**: The key progression axis is from laboratory → relevant → operational environment
- **Evidence-based**: Each TRL advancement requires objective evidence (test data, analysis reports, demonstrations)
- **Decision support**: TRL assessments feed into program milestone reviews and funding decisions

## TRL Calculator

NASA developed a TRL Calculator tool that asks evaluators a series of yes/no questions to determine TRL. This reduces subjectivity but has been criticized for binary responses to nuanced maturity questions.

## Relevance to PrismOS

NASA TRL definitions are the canonical reference for the `trl` field on the PrismOS Project data model. The 1-9 integer range, descriptive labels, and stage-mapping originate from this framework.
