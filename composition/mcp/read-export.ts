import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import * as z from '@/shared/lib/zod';
import { importFromJson } from '@/composition/data/import-export';
import { settled, type PortfolioData } from './portfolio-answers';

/** Export JSON's file name, with the " (1)" a browser adds to a second one. The app was called PrismOS until 0.9.0. */
const EXPORT_NAME = /^(pippin|prismos)-export-.*\.json$/;

export interface PortfolioReading {
  data: PortfolioData;
  /** ISO 8601: when the file was exported, or the database read. */
  asOf: string;
}

/** The file itself, or a folder's newest export, so a later download is read without a new setup. */
async function newestExport(place: string): Promise<string> {
  if (!(await stat(place)).isDirectory()) return place;
  const names = (await readdir(place)).filter((name) => EXPORT_NAME.test(name));
  const files = await Promise.all(names.map(async (name) => ({ file: path.join(place, name), at: (await stat(path.join(place, name))).mtimeMs })));
  const [newest] = files.sort((a, b) => b.at - a.at);
  if (!newest) throw new Error(`No Pippin export is in ${place}. In Pippin, use Export JSON and save the file there.`);
  return newest.file;
}

/** Reads the export afresh, checked as the app checks an import. Throws what a person can act on. */
export async function readExport(place: string): Promise<PortfolioReading> {
  const file = await newestExport(place);
  const text = await readFile(file, 'utf8');
  const result = importFromJson(text);
  if ('error' in result) throw new Error(`${path.basename(file)} cannot be read: ${result.error}`);
  const { exportedAt } = z.object({ exportedAt: z.string() }).parse(JSON.parse(text));
  return { data: settled(result.data), asOf: exportedAt };
}
