/**
 * The version of the shape records are stored and exported in: a file carries it, and so does this
 * browser's storage. Raise the minor number when a stored field or entity joins
 * (`__tests__/data-format.test.ts` fails until then): an older build drops keys it does not know, so
 * it refuses a file of a later version, and a page of it refuses to save over later data.
 *
 * 1.2.0 added objectives, 1.3.0 the projects' key-result links, 1.4.0 the scorecards, 1.5.0 the
 * projects' risks and start date, the raters' accounts, the Yes or No of a threshold criterion, the
 * criteria a review left open, when and by whom each attendee was signed off, and the costs entered as $0,
 * 1.6.0 why a project was killed, 1.7.0 the group estimates behind a project's probabilities, its
 * assumptions, those a gate decided on, the token an AI agent added a risk or an idea with, and AI runs
 * an agent sent (a new `source`, which the test cannot see).
 */
export const DATA_FORMAT = '1.7.0';

/** Whether a version has parts this build does not know: a later major or minor number. */
export function isNewerFormat(version: string): boolean {
  const [major = 0, minor = 0] = version.split('.').map(Number);
  const [ourMajor = 0, ourMinor = 0] = DATA_FORMAT.split('.').map(Number);
  return major > ourMajor || (major === ourMajor && minor > ourMinor);
}
