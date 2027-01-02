/**
 * The version a JSON export carries. Raise the minor number of both formats when a stored field or entity joins
 * (`__tests__/data-format.test.ts` fails until then): an older build drops keys it does not know, so
 * it refuses a file of a later version, and a page of it refuses to save over later data.
 *
 * 1.2.0 added objectives, 1.3.0 the projects' key-result links, 1.4.0 the scorecards, 1.5.0 the
 * projects' risks and start date, the raters' accounts, the Yes or No of a threshold criterion, the
 * criteria a review left open, when and by whom each attendee was signed off, and the costs entered as $0,
 * 1.6.0 why a project was killed, 1.7.0 the group estimates behind a project's probabilities, its
 * assumptions, those a gate decided on, the token an AI agent added a risk or an idea with, and AI runs
 * an agent sent (a new `source`, which the test cannot see), 1.8.0 the project and financial context
 * at a gate decision and the budget and method that selected a scenario's projects. 1.9.0 adds
 * portfolio snapshots, per-field estimates, Hold terms, promotion choices and funding rules. 1.10.0 was the
 * browser's alone, for compressed histories, so 1.11.0 is the next of both: "Names like this one".
 * 1.12.0 adds weekly staffing in the portfolio settings and import evidence in financials.
 * 1.13.0 adds a project's discussion at each gate.
 * 1.14.0 adds stage deliverable URL links on projects and industry preset in portfolio settings.
 */
export const DATA_FORMAT = '1.14.0';

// The version on what this browser holds. It is ahead of the export's when only the way of storing changed, as in
// 1.10.0. The next field addition must advance both numbers past this one.
export const BROWSER_FORMAT = '1.14.0';

/** Whether a version has parts this build does not know: a later major or minor number. */
function newerThan(version: string, current: string): boolean {
  const [major = 0, minor = 0] = version.split('.').map(Number);
  const [ourMajor = 0, ourMinor = 0] = current.split('.').map(Number);
  return major > ourMajor || (major === ourMajor && minor > ourMinor);
}

export const isNewerFormat = (version: string) => newerThan(version, DATA_FORMAT);
export const isNewerBrowserFormat = (version: string) => newerThan(version, BROWSER_FORMAT);
