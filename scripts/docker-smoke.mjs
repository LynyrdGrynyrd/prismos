// The docker-smoke CI job's check, run inside the PrismOS container:
//   docker compose exec -T prismos node --input-type=module - <seed|check> < scripts/docker-smoke.mjs
// seed signs up the owner and creates a project; check, after a restart, signs in and finds it.
const phase = process.argv[2];
if (phase !== 'seed' && phase !== 'check') throw new Error(`Unknown phase ${String(phase)}: use seed or check`);

const base = 'http://127.0.0.1:3000';
const headers = { 'content-type': 'application/json', origin: process.env.BETTER_AUTH_URL };
const owner = { email: 'owner@example.test', password: 'docker-smoke-password-9' };
const project = {
  id: 'docker-smoke-project',
  portfolioId: 'portfolio-1',
  name: 'Docker Smoke Project',
  description: 'Created by the docker-smoke check',
  stage: 'development',
  gateNumber: 3,
  innovationType: 'adjacent',
  status: 'active',
  trl: 4,
  processVariant: 'full',
  trackType: 'commercial',
  sponsor: 'Smoke Sponsor',
  lead: 'Smoke Lead',
  teamMembers: [],
  stakeholders: [],
  prismEvaluations: [],
  financials: {
    devCost: 600000,
    commercializationCost: 500000,
    validationCost: 700000,
    feasibilityCost: 100000,
    discountRate: 0,
    cashFlows: [{ year: 1, amount: 8000000 }],
    probabilityFeasibilitySuccess: 0.8,
    probabilityDevelopmentSuccess: 0.625,
    probabilityValidationSuccess: 0.8,
    probabilityCommercialSuccess: 0.6,
    resourcesRemaining: 1000000,
    resourcesRemainingUnit: 'dollars',
    // Stored projects carry their derived values, which the app settles before saving. Undiscounted,
    // these inputs give the Robo-Picker figures: PV $8,000,000, Gate 3 ECV $1,112,500, PI 1.1125.
    pv: 8000000,
    ecv: 1112500,
    productivityIndex: 1.1125,
  },
  tags: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

async function call(path, init = {}) {
  const response = await fetch(base + path, init);
  if (!response.ok) throw new Error(`${init.method ?? 'GET'} ${path} answered ${response.status}: ${await response.text()}`);
  return response;
}

const ready = await (await call('/api/ready')).json();
if (ready.mode !== 'db' || ready.authEnabled !== true) throw new Error(`/api/ready is not DB mode with auth: ${JSON.stringify(ready)}`);

const signIn = phase === 'seed'
  ? call('/api/auth/sign-up/email', { method: 'POST', headers, body: JSON.stringify({ name: 'Smoke Owner', ...owner }) })
  : call('/api/auth/sign-in/email', { method: 'POST', headers, body: JSON.stringify(owner) });
const cookie = (await signIn).headers.getSetCookie().map((line) => line.split(';')[0]).join('; ');

if (phase === 'seed') {
  await call('/api/dal/projects', { method: 'POST', headers: { ...headers, cookie }, body: JSON.stringify(project) });
}

const projects = await (await call('/api/dal/projects', { headers: { cookie } })).json();
if (!projects.some((stored) => stored.id === project.id)) throw new Error(`${project.id} is not stored: ${JSON.stringify(projects)}`);
console.log(`docker-smoke ${phase}: ok`);
