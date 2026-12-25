import { describe, expect, it } from 'vitest';
import { makeObjective } from '@/composition/testing/fixtures/objectives';
import { ObjectiveFormSchema, emptyKeyResult, keyResultsFrom, objectiveFields } from '../objective-form';

describe('objective form values', () => {
  const objective = makeObjective('okr-a', 'Grow circular sales', 0, {
    keyResults: [
      { id: 'kr-1', title: 'Recycled-content sales', unit: '%', baseline: 8, target: 25, current: 14.5, dueDate: '2027-06-30' },
      { id: 'kr-2', title: 'Certified grades', unit: '', baseline: null, target: 3, current: null, dueDate: null },
    ],
  });

  it('turns an objective into fields and back without changing its key results', () => {
    expect(keyResultsFrom(objectiveFields(objective))).toEqual(objective.keyResults);
  });

  it('saves a blank number or date as null, and trims titles and units', () => {
    const values = { ...objectiveFields(), keyResults: [{ ...emptyKeyResult(), title: ' A result ', unit: ' % ', current: '0' }] };
    expect(keyResultsFrom(values)).toEqual([
      { id: values.keyResults[0]!.id, title: 'A result', unit: '%', baseline: null, target: null, current: 0, dueDate: null },
    ]);
  });

  it('refuses a blank title, text in a number field and a day that does not exist', () => {
    const result = ObjectiveFormSchema.safeParse({
      title: ' ',
      owner: '',
      period: '',
      keyResults: [{ ...emptyKeyResult(), title: 'A result', baseline: 'ten', dueDate: '2027-02-30' }],
    });
    expect(result.error?.issues.map((issue) => [issue.path.join('.'), issue.message])).toEqual([
      ['title', 'Title is required'],
      ['keyResults.0.baseline', 'Enter a number'],
      ['keyResults.0.dueDate', 'Enter a date'],
    ]);
  });

  it('refuses the year 27 a date field makes of "27"', () => {
    const result = ObjectiveFormSchema.safeParse({ title: 'Grow', owner: '', period: '', keyResults: [{ ...emptyKeyResult(), title: 'A result', dueDate: '0027-02-01' }] });
    expect(result.error?.issues.map((issue) => issue.message)).toEqual(['Enter a year from 2000 to 2099']);
  });
});
