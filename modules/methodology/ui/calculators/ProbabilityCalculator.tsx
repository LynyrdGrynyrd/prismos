'use client';

import { useState } from 'react';
import { PcEstimate, PtEstimate, type PcChoice, type TechScores } from '@/modules/financials/ui/ProbabilityEstimators';

/** Cooper's two probability tables (2023): Pc from Table 1, and Pt with Pd = Pt / Pv from Table 2. */
export function ProbabilityCalculator() {
  const [choice, setChoice] = useState<PcChoice>({ advantage: null, leverage: null });
  const [scores, setScores] = useState<TechScores>({});
  const [pvText, setPvText] = useState('80');

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <section aria-label="Pc, Table 1" className="space-y-3">
        <p className="text-sm font-semibold">Pc, commercial success (Table 1)</p>
        <PcEstimate choice={choice} onChange={setChoice} />
      </section>
      <section aria-label="Pt, Table 2" className="space-y-3">
        <p className="text-sm font-semibold">Pt, technical success (Table 2)</p>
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
