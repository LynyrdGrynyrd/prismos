import Link from 'next/link';
import { calculateAllFinancials } from '@/modules/financials/model';
import type { GateReviewRecord } from '@/modules/gates/model';
import { METHODOLOGY_FRAMEWORKS } from '@/modules/methodology/model';
import {
  calculateAllPrism,
  DEFAULT_PS_MODEL,
  PRISM_CRITERIA,
  PS_DISCLAIMER,
  PS_PRISM_LABEL,
  formatPs,
  rankCriteriaByImpact,
} from '@/modules/prism/model';
import { currentEvaluation, isPrismComplete, type PrismProject } from '@/modules/projects/model';
import { formatCurrency, formatCurrencyShort, formatDate, formatResources, labelize, NO_VALUE } from '@/shared/lib/format-utils';

/** The worked example is the flagship at Gate 4, so its ECV is Gate 4's formula. */
const GATE = 4;

const SIGNED = new Intl.NumberFormat('en-US', {
  signDisplay: 'exceptZero',
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

const SECTION_TITLE = 'mb-2 border-b pb-1 text-lg font-semibold';

const firstCitation = (id: string) => METHODOLOGY_FRAMEWORKS.find((f) => f.id === id)?.citations[0]?.text;

const METHODS = [
  {
    name: 'PRISM',
    text: `${PRISM_CRITERIA.length} weighted criteria, each scored 1-10 by every rater, give a score out of 100 and an estimated Ps.`,
    citation: firstCitation('prism'),
  },
  {
    name: 'Gate-specific ECV',
    text: 'Expected commercial value with the formula for the gate the project has passed: money already spent drops out.',
    citation: firstCitation('ecv-gate-specific'),
  },
  {
    name: 'Productivity index',
    text: 'ECV ÷ resources remaining: the return on the money still to spend.',
    citation: firstCitation('productivity-index'),
  },
  {
    name: 'Portfolio map',
    text: 'Ps across, ECV up, in four quadrants: Pearls, Oysters, Bread & Butter and White Elephants.',
    citation: 'Cooper, R.G., Edgett, S.J., & Kleinschmidt, E.J. (2001). Portfolio Management for New Products. Basic Books, 2nd ed.',
  },
  {
    name: 'Strategic buckets',
    text: 'Target shares of resources by innovation type, set against the actual split.',
    citation: firstCitation('strategic-buckets'),
  },
  {
    name: 'The stage-gate process',
    text: 'At each gate: Go, Conditional Go, Kill, Hold or Recycle, against must-meet and should-meet criteria.',
    citation: firstCitation('gates-with-teeth'),
  },
];

/** The ECV symbols the Gate 4 formula uses, defined as the methodology page defines them. */
const ECV_SYMBOLS = ['S', 'Pc', 'Pv', 'C', 'V'];
const ecvVariables = (METHODOLOGY_FRAMEWORKS.find((f) => f.id === 'ecv-gate-specific')?.formula.variables ?? []).filter((v) =>
  ECV_SYMBOLS.includes(v.symbol),
);

/**
 * The case-study page: what PrismOS does, the Cooper methods it implements and
 * the flagship worked through at Gate 4. Every number is computed here from the
 * project's inputs, never typed.
 *
 * @see Cooper, R.G., Edgett, S.J., & Kleinschmidt, E.J. (2001). Portfolio Management for New Products. Basic Books, 2nd ed. (Gate 4 ECV, PI)
 * @see Cooper, R.G. (2025). "Predicting New-Product Success: The PRISM Scoring Model." RTM, 68(4).
 */
export function CaseStudy({ project, reviews }: { project: PrismProject; reviews: GateReviewRecord[] }) {
  const financials = calculateAllFinancials(project.financials, GATE);
  const { pv, ecv, productivityIndex, resourcesRemaining, resourcesRemainingUnit } = financials;
  const { probabilityCommercialSuccess: pc, probabilityValidationSuccess: pValidation, commercializationCost, validationCost } = financials;
  const evaluation = currentEvaluation(project);
  const prism = evaluation ? calculateAllPrism(evaluation, DEFAULT_PS_MODEL) : null;
  const complete = prism && isPrismComplete(prism) ? prism : null;
  const raters = evaluation?.raters.filter((r) => r.type === 'human').length ?? 0;
  const strengths = complete ? rankCriteriaByImpact(complete.mainScores).rows.filter((r) => r.impact > 0).slice(0, 3) : [];
  const ecvText = ecv === null ? NO_VALUE : formatCurrencyShort(ecv);
  const piText = productivityIndex === undefined ? NO_VALUE : productivityIndex.toFixed(2);
  const resourcesText = formatResources(resourcesRemaining, resourcesRemainingUnit);
  // The formula lines show exact dollars, so a reader can redo the sums.
  const ecvExact = ecv === null ? NO_VALUE : formatCurrency(ecv);
  const resourcesExact = resourcesRemainingUnit === 'dollars' ? formatCurrency(resourcesRemaining) : resourcesText;

  const numbers = [
    { term: `PRISM score, ${raters} raters`, value: complete ? `${complete.totalScore.toFixed(1)} of 100` : NO_VALUE },
    { term: PS_PRISM_LABEL, value: complete ? formatPs(complete.ps) : NO_VALUE },
    { term: `ECV (Gate ${GATE})`, value: ecvText },
    { term: 'PI', value: piText },
    { term: 'Resources remaining', value: resourcesText },
  ];

  return (
    <main id="main-content" className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-12 print:gap-5 print:py-0">
      <h1 className="text-3xl font-bold tracking-tight">Case Study: {project.name}</h1>

      <section aria-labelledby="case-what">
        <h2 id="case-what" className={SECTION_TITLE}>What PrismOS Does</h2>
        <p>
          PrismOS is an open-source portfolio tool for new-product projects. A team scores each project with
          Cooper&apos;s PRISM model, values it with the expected commercial value (ECV) formula for its gate, ranks
          projects by productivity index and records each gate decision of the stage-gate process. The project below
          comes from the sample data: its company, customers and people are fictional.
        </p>
      </section>

      <section aria-labelledby="case-methods">
        <h2 id="case-methods" className={SECTION_TITLE}>Cooper&apos;s Methods in PrismOS</h2>
        <dl className="flex flex-col gap-3">
          {METHODS.map(({ name, text, citation }) => (
            <div key={name}>
              <dt className="font-semibold">{name}</dt>
              <dd>{text}</dd>
              {citation && <dd className="text-sm text-muted-foreground">{citation}</dd>}
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="case-example" className="flex flex-col gap-4">
        <h2 id="case-example" className={SECTION_TITLE}>Gate {GATE} Worked Example</h2>
        <p>{project.description}</p>
        <div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
            {numbers.map(({ term, value }) => (
              <div key={term}>
                <dt className="text-sm text-muted-foreground">{term}</dt>
                <dd className="text-lg font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          {complete && <p className="mt-2 text-sm text-muted-foreground">{PS_DISCLAIMER}</p>}
        </div>

        <div>
          <h3 className="mb-1 font-semibold">Expected Commercial Value at Gate {GATE}</h3>
          <p className="font-mono text-sm">ECV = S × Pc × Pv − C × Pv − V</p>
          <p className="font-mono text-sm tabular-nums">
            = {formatCurrency(pv)} × {pc.toFixed(2)} × {pValidation.toFixed(2)} − {formatCurrency(commercializationCost)} × {pValidation.toFixed(2)} − {formatCurrency(validationCost)} = {ecvExact}
          </p>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 text-sm">
            {ecvVariables.map((v) => (
              <div key={v.symbol} className="contents">
                <dt className="font-mono">{v.symbol}</dt>
                <dd>{v.description}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 font-mono text-sm tabular-nums">
            PI = ECV ÷ resources remaining = {ecvExact} ÷ {resourcesExact} = {piText}
          </p>
        </div>

        {strengths.length > 0 && (
          <div>
            <h3 id="case-strengths" className="mb-1 font-semibold">Top Strengths by Weighted Impact</h3>
            <ol aria-labelledby="case-strengths" className="list-decimal pl-5">
              {strengths.map((r) => (
                <li key={r.id}>{`${r.name} (${SIGNED.format(r.impact)})`}</li>
              ))}
            </ol>
          </div>
        )}
      </section>

      <section aria-labelledby="case-qualification">
        <h2 id="case-qualification" className={SECTION_TITLE}>Customer Qualification</h2>
        <table aria-labelledby="case-qualification" className="w-full text-left">
          <thead className="text-sm text-muted-foreground">
            <tr>
              <th scope="col" className="py-1 font-medium">Customer</th>
              <th scope="col" className="py-1 font-medium">Stage</th>
            </tr>
          </thead>
          <tbody>
            {(project.customerQualifications ?? []).map((q) => (
              <tr key={q.id} className="border-t">
                <td className="py-1">{q.customer}</td>
                <td className="py-1">{labelize(q.stage)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section aria-labelledby="case-history">
        <h2 id="case-history" className={SECTION_TITLE}>Gate History</h2>
        <ol aria-labelledby="case-history" className="flex flex-col gap-2">
          {reviews.map((review) => (
            <li key={review.id}>
              <span className="font-semibold">{`Gate ${review.gateNumber}: ${labelize(review.decision)}, ${formatDate(review.reviewDate)}.`}</span>
              {` ${review.rationale} ${review.deliverables.filter((d) => d.complete).length} of ${review.deliverables.length} deliverables done, ${review.attendees.filter((a) => a.signedOff).length} of ${review.attendees.length} signed off.`}
              {review.conditions?.map((c) => ` Condition: ${c.text}, due ${formatDate(c.dueDate)}.`)}
            </li>
          ))}
        </ol>
      </section>

      <nav aria-label="Case study" className="flex flex-wrap gap-4 print:hidden">
        <Link href={`/pipeline/${project.id}`} className="font-medium underline underline-offset-4">
          Open the project
        </Link>
        <Link href="/dashboard" className="font-medium underline underline-offset-4">
          Open the dashboard
        </Link>
      </nav>
    </main>
  );
}
