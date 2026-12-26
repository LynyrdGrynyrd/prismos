import fs from 'node:fs';
import path from 'node:path';

const files = ['app', 'composition', 'modules', 'platform', 'shared'].flatMap((root) =>
  fs
    .readdirSync(root, { recursive: true, encoding: 'utf8' })
    .map((file) => path.join(root, file).split(path.sep).join('/'))
    .filter((file) => file.endsWith('.tsx') && !file.includes('__tests__')),
);

const matches = (pattern: RegExp) => files.flatMap((file) => [...fs.readFileSync(file, 'utf8').matchAll(pattern)].map(([text]) => `${file}: ${text}`));

// Safari's vh is the height with its toolbars hidden, so such a box runs behind them. The dialog
// primitives set the height; a list inside one takes dvh.
it('limits no height in vh', () => {
  expect(matches(/max-h-\[\d+vh\]/g)).toEqual([]);
});

// Safari on an iPhone zooms the page into a field whose text is under 16px. The shared fields are 16px
// below md, so a caller that wants smaller text says md:text-xs.
it('gives no field small text on a phone', () => {
  expect(matches(/<(?:Input|Textarea|MoneyInput|AmountField|PercentField|input|textarea)\b(?:=>|[^>])*?\bclassName="[^"]*(?<![\w:-])text-(?:xs|sm)\b/g)).toEqual([]);
});
