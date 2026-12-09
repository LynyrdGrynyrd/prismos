/**
 * Technology Readiness Level labels (1-9).
 * TRL field on PrismProject must be stored as number (1-9), not string.
 *
 * @see ISO 16290:2013. Space TRL definitions.
 * @see Cooper, R.G. (2025). Complementary frameworks for the stage-gate process.
 */
export const TRL_LABELS: Record<number, string> = {
  1: 'Basic principles observed',
  2: 'Technology concept formulated',
  3: 'Experimental proof of concept',
  4: 'Technology validated in lab',
  5: 'Technology validated in relevant environment',
  6: 'Technology demonstrated in relevant environment',
  7: 'System prototype in operational environment',
  8: 'System complete and qualified',
  9: 'Actual system proven in operational environment',
};
