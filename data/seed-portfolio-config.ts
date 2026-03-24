import type { PortfolioConfig, Partner, InvestingPartner } from '@/types/portfolio';
import { BUILT_IN_TEMPLATES } from '@/types/stage-template';
import { seedProjects } from './seed-projects';

function getPartnerProjects(name: string) {
  const needle = name.toLowerCase();

  return seedProjects
    .filter((project) => project.partnerName.toLowerCase().includes(needle))
    .map((project) => project.id);
}

const ecosystemPartnerSeeds: Array<Pick<Partner, 'name' | 'type'> & { key?: string; logoUrl?: string }> = [
  { name: 'University of Akron', type: 'research', logoUrl: '/logos/cornerstone/uakron-ceps.jpg' },
  { name: 'Case Western Reserve University', type: 'research', logoUrl: '/logos/investing/cwru.png' },
  { name: 'Goodyear', type: 'investing', logoUrl: '/logos/investing/goodyear.png' },
  { name: 'Bridgestone', type: 'investing', logoUrl: '/logos/investing/bridgestone.png' },
  { name: 'Huntsman International', type: 'investing', logoUrl: '/logos/investing/huntsman.png' },
  { name: 'Flexsys', type: 'investing', logoUrl: '/logos/investing/flexsys.png' },
  { name: 'Synthomer', type: 'investing', logoUrl: '/logos/investing/synthomer.png' },
  { name: 'Peak Nano', type: 'investing', logoUrl: '/logos/investing/nfm.png' },
  { name: 'Promerus', type: 'investing', logoUrl: '/logos/investing/promerus.png' },
  { name: 'Full Circle Technologies', type: 'investing', logoUrl: '/logos/investing/full-circle.jpg' },
  { name: 'BioVerde', type: 'investing', logoUrl: '/logos/investing/bioverde.png' },
  { name: 'Auxilium Health', type: 'investing' },
  { name: 'PolyKinetix', type: 'investing', logoUrl: '/logos/investing/polykinetix.png' },
  { name: 'EDA (Federal)', type: 'community' },
  { name: 'Ohio Dept. of Development', type: 'community' },
  { name: 'Greater Akron Chamber', type: 'community', logoUrl: '/logos/cornerstone/gac.jpg' },
];

const PARTNER_TYPE_PRIORITY: Record<Partner['type'], number> = {
  cornerstone: 4,
  research: 3,
  investing: 2,
  community: 1,
};

const PARTNER_ALIASES: Record<string, string> = {
  bioverde: 'BioVerde',
  'full circle technologies llc': 'Full Circle Technologies',
  'bridgestone americas inc': 'Bridgestone',
  huntsman: 'Huntsman International',
  'greater akron chamber gac': 'Greater Akron Chamber',
  teamneo: 'Team NEO',
};

function normalizePartnerName(name: string) {
  return name
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function canonicalPartnerName(name: string) {
  const normalized = normalizePartnerName(name);
  return PARTNER_ALIASES[normalized] ?? name;
}

function toPartnerKey(name: string) {
  return normalizePartnerName(canonicalPartnerName(name));
}

function createPartnerEntity(input: {
  name: string;
  type: Partner['type'];
  website?: string;
  logoUrl?: string;
}) {
  const canonicalName = canonicalPartnerName(input.name);

  return {
    id: `partner-${toPartnerKey(canonicalName).replace(/[^a-z0-9]+/g, '-')}`,
    name: canonicalName,
    type: input.type,
    logoUrl: input.logoUrl,
    website: input.website,
    projects: getPartnerProjects(canonicalName),
    contacts: [],
    relationship: {
      stage: 'active' as const,
    },
  } satisfies Partner;
}

const investingPartners: InvestingPartner[] = [
  { name: 'ACE Laboratories', url: 'https://www.ace-laboratories.com/', logo: '/logos/investing/ace-laboratories.png' },
  { name: 'AES (Additive Engineering Solutions)', url: 'http://www.additiveeng.com/blog', logo: '/logos/investing/aes.png' },
  { name: 'AMCI (Advanced Materials and Liquid Crystal Institute)', url: 'https://www.kent.edu/amlci', logo: '/logos/investing/amci.png' },
  { name: 'ARDL (Akron Rubber Development Laboratory, Inc.)', url: 'http://www.ardl.com/', logo: '/logos/investing/ardl.jpg' },
  { name: 'Alterra', url: 'https://www.alterra360.com', logo: '/logos/investing/alterra.png' },
  { name: 'Rubber Division, American Chemical Society', url: 'http://www.rubber.org/', logo: '/logos/investing/rubber-division-acs.png' },
  { name: 'Amware Cotter Warehouses LLC', url: 'http://www.cotterwhse.com/', logo: '/logos/investing/amware.png' },
  { name: 'Aries Science & Technology', url: 'https://ariesst.com/', logo: '/logos/investing/aries.jpg' },
  { name: 'Avery Dennison', url: 'https://www.averydennison.com/', logo: '/logos/investing/avery-dennison.jpg' },
  { name: 'Avient', url: 'http://www.avient.com/', logo: '/logos/investing/avient.png' },
  { name: 'Bioverde', url: 'https://bioverde.us/', logo: '/logos/investing/bioverde.png' },
  { name: 'Bounce Innovation Hub', url: 'https://www.bouncehub.org/', logo: '/logos/investing/bounce.png' },
  { name: 'Braskem', url: 'http://www.braskem.com/usa', logo: '/logos/investing/braskem.png' },
  { name: 'Bridgestone Americas, Inc.', url: 'https://www.bridgestoneamericas.com/', logo: '/logos/investing/bridgestone.png' },
  { name: 'Case Western Reserve University', url: 'https://case.edu/', logo: '/logos/investing/cwru.png' },
  { name: 'Chemstress Engineers + Design Builders', url: 'http://www.chemstress.com/', logo: '/logos/investing/chemstress.png' },
  { name: 'Emerson Thomson Bennett, LLC', url: 'https://www.etblaw.com/', logo: '/logos/investing/emerson-thomson-bennett.jpg' },
  { name: 'Ferriot', url: 'http://www.ferriot.com/', logo: '/logos/investing/ferriot.png' },
  { name: 'Finite Fiber', url: 'http://www.finitefiber.com/', logo: '/logos/investing/finite-fiber.png' },
  { name: 'Flexsys', url: 'http://www.flexsys.com/', logo: '/logos/investing/flexsys.png' },
  { name: 'Full Circle Technologies, LLC', url: 'https://fullcircle-tech.com/', logo: '/logos/investing/full-circle.jpg' },
  { name: 'G3', url: 'https://g3machinery.com/en/', logo: '/logos/investing/g3.jpg' },
  { name: 'Goodyear', url: 'http://www.goodyear.com/', logo: '/logos/investing/goodyear.png' },
  { name: 'Harwick Standard', url: 'http://harwick.com/', logo: '/logos/investing/harwick-standard.png' },
  { name: 'Huntsman', url: 'https://www.huntsman.com/', logo: '/logos/investing/huntsman.png' },
  { name: 'JMP Industries Inc.', url: 'https://www.jmpind.com/', logo: '/logos/investing/jmp.png' },
  { name: 'Kraton', url: 'https://kraton.com/', logo: '/logos/investing/kraton.png' },
  { name: 'Kumho Tire', url: 'http://www.kumhotire.com/', logo: '/logos/investing/kumho-tire.jpg' },
  { name: 'LG Chem', url: 'https://www.lgchem.com/', logo: '/logos/investing/lg-chem.jpg' },
  { name: 'LTA', url: 'https://www.ltaresearch.com/', logo: '/logos/investing/lta.png' },
  { name: 'NFM', url: 'http://www.nfm.net/', logo: '/logos/investing/nfm.png' },
  { name: 'NovationSi', url: 'https://novationsi.com/', logo: '/logos/investing/novationsi.png' },
  { name: 'Parker', url: 'http://www.parker.com/', logo: '/logos/investing/parker.png' },
  { name: 'PolyKinetix', url: 'https://polykinetix.com/', logo: '/logos/investing/polykinetix.png' },
  { name: 'Promerus', url: 'https://www.promerus.com/', logo: '/logos/investing/promerus.png' },
  { name: 'Seaman Corporation', url: 'http://www.seamancorp.com/', logo: '/logos/investing/seaman.png' },
  { name: 'Smithers', url: 'http://www.smithers.com/', logo: '/logos/investing/smithers.png' },
  { name: 'Smithers-Oasis', url: 'https://www.smithersoasis.com/', logo: '/logos/investing/smithers-oasis.jpg' },
  { name: 'Summit Glove', url: 'http://www.summitglove.com/', logo: '/logos/investing/summit-glove.jpg' },
  { name: 'Synthomer', url: 'http://www.synthomer.com/', logo: '/logos/investing/synthomer.png' },
  { name: 'VentureFuel', url: 'https://www.venturefuel.net/', logo: '/logos/investing/venturefuel.png' },
];

const cornerstonePartners: InvestingPartner[] = [
  { name: 'Barberton Community Foundation', url: 'https://www.barbertoncf.org/', logo: '/logos/cornerstone/barberton-cf.jpg' },
  { name: 'City of Akron', url: 'http://www.akronohio.gov/', logo: '/logos/cornerstone/city-of-akron.png' },
  { name: 'County of Summit', url: 'https://co.summitoh.net/portal/County-of-Summit-Ohio.html', logo: '/logos/cornerstone/county-of-summit.png' },
  { name: 'The University of Akron, College of Engineering and Polymer Science', url: 'https://www.uakron.edu/engineering/', logo: '/logos/cornerstone/uakron-ceps.jpg' },
  { name: 'Greater Akron Chamber (GAC)', url: 'https://greaterakronchamber.org/', logo: '/logos/cornerstone/gac.jpg' },
  { name: 'GAR Foundation', url: 'http://www.garfoundation.org/', logo: '/logos/cornerstone/gar-foundation.jpg' },
  { name: 'TeamNEO', url: 'http://www.teamneo.org/', logo: '/logos/cornerstone/teamneo.jpg' },
];

const partnerEcosystem = [
  ...ecosystemPartnerSeeds.map((partner) => createPartnerEntity({
    name: partner.name,
    type: partner.type,
    logoUrl: partner.logoUrl,
  })),
  ...investingPartners.map((partner) => createPartnerEntity({
    name: partner.name,
    type: 'investing',
    website: partner.url,
    logoUrl: partner.logo,
  })),
  ...cornerstonePartners.map((partner) => createPartnerEntity({
    name: partner.name,
    type: 'cornerstone',
    website: partner.url,
    logoUrl: partner.logo,
  })),
].reduce<Partner[]>((accumulator, partner) => {
  const key = toPartnerKey(partner.name);
  const existing = accumulator.find((candidate) => toPartnerKey(candidate.name) === key);

  if (!existing) {
    accumulator.push(partner);
    return accumulator;
  }

  existing.projects = Array.from(new Set([...existing.projects, ...partner.projects]));
  existing.website ??= partner.website;
  existing.logoUrl ??= partner.logoUrl;
  existing.relationship ??= partner.relationship;

  if (PARTNER_TYPE_PRIORITY[partner.type] > PARTNER_TYPE_PRIORITY[existing.type]) {
    existing.type = partner.type;
  }

  return accumulator;
}, []);

export const seedPortfolioConfig: PortfolioConfig = {
  fundingSources: [
    {
      id: 'eda-tech-hub',
      name: 'EDA Tech Hub Phase 2',
      source: 'federal',
      totalAmount: 51000000,
      matchAmount: 7000000,
      status: 'active-disbursing',
      awardDate: '2024-07-02',
    },
    {
      id: 'ohio-innovation-hub',
      name: 'Ohio Innovation Hubs Program',
      source: 'state',
      totalAmount: 31250000,
      matchAmount: 10400000,
      status: 'active-disbursing',
      awardDate: '2024-09-05',
    },
    {
      id: 'eda-apex-workforce',
      name: 'EDA Good Jobs Challenge (APEX)',
      source: 'federal',
      totalAmount: 3000000,
      matchAmount: 3400000,
      status: 'active',
      awardDate: '2025-01-14',
    },
  ],
  governanceStructure: {
    leadershipCommittee: {
      established: '2024-01',
      coChairs: [
        { name: 'Steve Millard', title: 'President & CEO', org: 'Greater Akron Chamber' },
        { name: 'Erin Spring', title: 'Sr Director, Global Material Science', org: 'Goodyear' },
        { name: 'Mark Smale', title: 'Executive Director, Advanced Polymer Science', org: 'Bridgestone' },
      ],
      viceChair: {
        name: 'Raymond Somich',
        title: 'Global Director, Government & External Affairs',
        org: 'Synthomer',
      },
    },
    advisoryCouncil: {
      established: '2022-01-10',
      memberCount: 32,
    },
    operationalStaff: [
      { name: 'Hans Dorfi', title: 'Executive Director & CIO' },
      { name: 'Sarah Deitrick', title: 'Director of Operations' },
      { name: 'Chad Jasiunas', title: 'Director, Polymer Innovation' },
      { name: 'Marshall Moore', title: 'Senior Industry Advisor' },
    ],
  },
  performanceTargets: {
    deadline: '2031-12-31',
    metrics: {
      jobsCreated: 2400,
      jobsCreatedTechHub: 4000,
      workersTrainedSTEM: 500,
      researchFundingAttracted: 75000000,
      economicImpactAdded: 43000000,
      totalEconomicImpactTechHub: 5000000000,
      privateInvestmentTarget: 1000000000,
      workforcePlacements: 320,
      workforceEnrollments: 500,
    },
  },
  quarterlySnapshots: [
    {
      id: 'snap-2025-q3',
      quarter: '2025-Q3',
      capturedAt: '2025-09-30T23:59:59.000Z',
      projectCounts: {
        discovery: 2,
        validation: 2,
        launch: 1,
      },
      projectsByStatus: {
        active: 5,
        paused: 0,
        pivoted: 0,
        closed: 0,
      },
      sectorDistribution: {
        sustainability: 2,
        mobility: 1,
        healthcare: 1,
        advancedManufacturing: 1,
      },
      totalFunding: 51000000,
      fundingBySource: {
        'EDA Tech Hub Phase 2': 51000000,
      },
      kpiProgress: {
        jobsCreated: 90,
        jobsCreatedTechHub: 120,
        workersTrainedSTEM: 0,
        researchFundingAttracted: 51000000,
        economicImpactAdded: 7500000,
        totalEconomicImpactTechHub: 220000000,
        privateInvestmentTarget: 35000000,
        workforcePlacements: 18,
        workforceEnrollments: 24,
      },
      riskSummary: {
        high: 2,
        medium: 4,
        low: 3,
      },
      partnerHealth: {
        green: 10,
        yellow: 4,
        red: 1,
      },
      ideasCount: {
        submitted: 3,
        promoted: 0,
        declined: 0,
      },
      pipelineValue: 0,
    },
    {
      id: 'snap-2025-q4',
      quarter: '2025-Q4',
      capturedAt: '2025-12-31T23:59:59.000Z',
      projectCounts: {
        discovery: 3,
        validation: 5,
        development: 3,
        launch: 2,
      },
      projectsByStatus: {
        active: 13,
        paused: 0,
        pivoted: 0,
        closed: 0,
      },
      sectorDistribution: {
        sustainability: 4,
        mobility: 2,
        healthcare: 2,
        advancedManufacturing: 3,
        materials: 2,
      },
      totalFunding: 85250000,
      fundingBySource: {
        'EDA Tech Hub Phase 2': 51000000,
        'Ohio Innovation Hubs Program': 31250000,
        'EDA Good Jobs Challenge (APEX)': 3000000,
      },
      kpiProgress: {
        jobsCreated: 234,
        jobsCreatedTechHub: 312,
        workersTrainedSTEM: 0,
        researchFundingAttracted: 85250000,
        economicImpactAdded: 19500000,
        totalEconomicImpactTechHub: 615000000,
        privateInvestmentTarget: 85000000,
        workforcePlacements: 44,
        workforceEnrollments: 58,
      },
      riskSummary: {
        high: 3,
        medium: 6,
        low: 4,
      },
      partnerHealth: {
        green: 18,
        yellow: 7,
        red: 2,
      },
      ideasCount: {
        submitted: 5,
        promoted: 1,
        declined: 1,
      },
      pipelineValue: 0,
    },
    {
      id: 'snap-2026-q1',
      quarter: '2026-Q1',
      capturedAt: '2026-03-31T23:59:59.000Z',
      projectCounts: {
        discovery: 4,
        validation: 6,
        development: 4,
        launch: 4,
      },
      projectsByStatus: {
        active: 18,
        paused: 0,
        pivoted: 0,
        closed: 0,
      },
      sectorDistribution: {
        sustainability: 5,
        mobility: 3,
        healthcare: 3,
        advancedManufacturing: 4,
        materials: 3,
      },
      totalFunding: 85250000,
      fundingBySource: {
        'EDA Tech Hub Phase 2': 51000000,
        'Ohio Innovation Hubs Program': 31250000,
        'EDA Good Jobs Challenge (APEX)': 3000000,
      },
      kpiProgress: {
        jobsCreated: 324,
        jobsCreatedTechHub: 432,
        workersTrainedSTEM: 120,
        researchFundingAttracted: 85250000,
        economicImpactAdded: 27000000,
        totalEconomicImpactTechHub: 920000000,
        privateInvestmentTarget: 115000000,
        workforcePlacements: 68,
        workforceEnrollments: 88,
      },
      riskSummary: {
        high: 4,
        medium: 7,
        low: 5,
      },
      partnerHealth: {
        green: 24,
        yellow: 8,
        red: 2,
      },
      ideasCount: {
        submitted: 6,
        promoted: 2,
        declined: 1,
      },
      pipelineValue: 1800000,
    },
  ],
  governanceEvents: [],
  generatedReports: [],
  partnerEcosystem,
  investingPartners,
  timelineMilestones: [
    { date: '2022-01', label: 'Advisory Council formed', status: 'complete', category: 'governance' },
    { date: '2023-06', label: 'EDA Tech Hub Phase 1 designated', status: 'complete', category: 'funding' },
    { date: '2024-01', label: 'Leadership Committee established', status: 'complete', category: 'governance' },
    { date: '2024-07', label: 'EDA Tech Hub Phase 2 awarded ($51M)', status: 'complete', category: 'funding' },
    { date: '2024-09', label: 'Ohio Innovation Hubs awarded ($31.25M)', status: 'complete', category: 'funding' },
    { date: '2025-01', label: 'EDA Good Jobs (APEX) awarded ($3M)', status: 'complete', category: 'funding' },
    { date: '2025-06', label: 'Synthe6 Cohort 1 launched (8 startups)', status: 'complete', category: 'portfolio' },
    { date: '2025-09', label: 'Innovation Round 2 projects selected', status: 'complete', category: 'portfolio' },
    { date: '2026-03', label: 'Pilot facility design finalized', status: 'in-progress', category: 'infrastructure' },
    { date: '2026-06', label: 'Facility groundbreaking (Q2 2026)', status: 'planned', category: 'infrastructure' },
    { date: '2027-01', label: 'Facility operations launch', status: 'planned', category: 'infrastructure' },
    { date: '2028-01', label: 'Synthe6 Cohort 2 launch', status: 'planned', category: 'portfolio' },
    { date: '2031-12', label: 'Federal milestone targets due (2,400 jobs)', status: 'planned', category: 'performance' },
  ],
  infrastructure: [
    {
      projectId: 'INF-001',
      projectName: 'Innovation Pilot Facility',
      location: '100 Lincoln St, Akron, OH (adjacent to NPIC/UA campus)',
      fundingAmount: 25000000,
      status: 'pre-construction',
      constructionStart: 'Q2 2026',
      operationsStart: '2027',
      specs: {
        squareFootage: 19000,
        processBays: 4,
        bayTypes: ['Bioprocess', 'High-Pressure', 'General', 'TBD'],
        maxReactorVolume: '200L',
        batchScale: '10-100kg',
        highBayHeight: '40ft',
      },
      manager: 'Chad Jasiunas (Director, Polymer Innovation)',
    },
  ],
  riskRegister: [
    {
      id: 'R-001',
      description: 'Federal funding clawback (DOGE)',
      likelihood: 2,
      impact: 4,
      category: 'financial',
      mitigation: 'Revenue diversification plan; state funding backstop; industry co-investment commitments',
      owner: 'Director',
      status: 'monitoring',
    },
    {
      id: 'R-002',
      description: 'Round 1 data quality gaps',
      likelihood: 4,
      impact: 3,
      category: 'operational',
      mitigation: 'Partner verification outreach program; data entry sprint before Q2 board report',
      owner: 'PM',
      status: 'active',
    },
    {
      id: 'R-003',
      description: 'Pilot facility construction delays',
      likelihood: 2,
      impact: 4,
      category: 'infrastructure',
      mitigation: 'Monthly milestone tracking; contractor performance bonds; contingency timeline',
      owner: 'Facilities',
      status: 'monitoring',
    },
    {
      id: 'R-004',
      description: 'Workforce pipeline shortage',
      likelihood: 3,
      impact: 3,
      category: 'workforce',
      mitigation: 'University partnership expansion; APEX workforce training program; apprenticeship pipeline',
      owner: 'Workforce',
      status: 'active',
    },
    {
      id: 'R-005',
      description: 'Startup attrition in Synthe6 cohort',
      likelihood: 3,
      impact: 2,
      category: 'portfolio',
      mitigation: 'Mentorship program; bridge funding for promising startups; corporate partner matching',
      owner: 'Director',
      status: 'monitoring',
    },
    {
      id: 'R-006',
      description: 'IP leakage in collaborative projects',
      likelihood: 2,
      impact: 3,
      category: 'legal',
      mitigation: 'Standard IP agreements; tech transfer office coordination; NDA enforcement',
      owner: 'Legal',
      status: 'monitoring',
    },
  ],
  stageTemplates: BUILT_IN_TEMPLATES,
};
