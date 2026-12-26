'use client';

import { useId } from 'react';
import { stageRecordText } from '@/modules/gates/model/stage-record';
import { useStageRecords } from './use-stage-records';

/** How this portfolio's projects fared in the two stages Pt covers, Development and Testing; nothing before one has finished either. */
export function TechnicalStageCounts() {
  const id = useId();
  const records = useStageRecords().filter(({ stage }) => stage === 'Development' || stage === 'Testing');
  if (records.length === 0) return null;
  return (
    <div role="group" aria-labelledby={id} className="flex flex-col gap-2">
      <p id={id} className="text-sm font-medium">This portfolio</p>
      <dl className="grid gap-x-3 gap-y-1 text-xs sm:grid-cols-[auto_1fr]">
        {records.map((record) => (
          <div key={record.stage} className="contents">
            <dt className="text-muted-foreground">{record.stage}</dt>
            <dd>{stageRecordText(record)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
