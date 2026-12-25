'use client';

import { useState } from 'react';
import { PC_TABLE_TITLE, PT_TABLE_TITLE } from '@/modules/financials/model';
import { LaunchedSuccessTable, PcEstimate, PtEstimate, type PcChoice, type TechScores } from '@/modules/financials/ui/ProbabilityEstimators';

/** Cooper's two probability tables (2023): Pc from Table 1, and Pt with Pd = Pt / Pv from Table 2. */
export function ProbabilityCalculator() {
  const [choice, setChoice] = useState<PcChoice>({ advantage: null, leverage: null });
  const [scores, setScores] = useState<TechScores>({});
  const [pvText, setPvText] = useState('80');

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <section aria-label="Pc, Table 1" className="space-y-3">
        <LaunchedSuccessTable />
        <p className="text-sm font-semibold">{PC_TABLE_TITLE}</p>
        <PcEstimate choice={choice} onChange={setChoice} />
      </section>
      <section aria-label="Pt, Table 2" className="space-y-3">
        <p className="text-sm font-semibold">{PT_TABLE_TITLE}</p>
        <PtEstimate
          scores={scores}
          onScore={(key, score) => setScores({ ...scores, [key]: score })}
          pvText={pvText}
          onPvText={setPvText}
        />
      </section>
    </div>
  );
}
