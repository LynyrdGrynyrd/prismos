import fs from 'node:fs';
import path from 'node:path';

/**
 * In DB mode an open page takes in what colleagues stored, except while a dialog is open or something
 * carries `data-editing` (composition/providers/watch-team.ts). A form that is neither would have its
 * fields' base moved under it, and its save would go over a colleague's change with no word to anyone.
 */
const FINE_WITHOUT: Record<string, string> = {
  'modules/projects/ui/project-page/use-project-edit-form.ts': 'ProjectEditForm.tsx carries the mark',
  'modules/gates/ui/GateReviewForm.tsx': 'GateReviewDialog.tsx is its dialog',
  'modules/prism/ui/ProjectCanvas.tsx': 'useAutosave takes theirs in by field',
  'modules/prism/ui/ProjectCharterCard.tsx': 'useAutosave takes theirs in by field',
  'modules/strategy/ui/ScorecardPanel.tsx': 'adds a rater: nothing to go over',
};

const files = ['modules', 'composition', 'platform'].flatMap((root) =>
  fs
    .readdirSync(root, { recursive: true, encoding: 'utf8' })
    .map((file) => path.join(root, file).split(path.sep).join('/'))
    .filter((file) => /\/ui\/.*\.tsx?$/.test(file) && !file.includes('__tests__') && !file.startsWith('platform/auth/')),
);

it('every form over shared data is in a dialog or carries data-editing', () => {
  const bare = files.filter((file) => {
    const source = fs.readFileSync(file, 'utf8');
    return /<form\b|\buseForm[<(]/.test(source) && !/<DialogContent\b|data-editing/.test(source);
  });
  expect(bare.toSorted()).toEqual(Object.keys(FINE_WITHOUT).toSorted());
});

// These copy stored values without a form element, or hold it in another file.
it.each([
  'modules/projects/ui/project-page/ProjectEditForm.tsx',
  'modules/financials/ui/saved-field.tsx',
  'modules/financials/ui/FuzzyPayoffTab.tsx',
  'modules/financials/ui/MonteCarloTab.tsx',
  'modules/scenarios/ui/ScenarioPageContent.tsx',
])('%s carries data-editing', (file) => {
  expect(fs.readFileSync(file, 'utf8')).toContain('data-editing');
});
