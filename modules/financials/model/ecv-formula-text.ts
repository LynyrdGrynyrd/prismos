/**
 * Human-readable description of the ECV formula for each gate.
 * Used in UI tooltips and audit trail comments.
 *
 * @see Cooper, R.G. (2023). "Maximizing Productivity in Product Innovation." PDMA.
 */
export const GATE_ECV_FORMULA_DESCRIPTIONS: Record<number, string> = {
  1: 'Gate 1: Too early for ECV — use PRISM scorecard only',
  2: 'Gate 2: ECV = S × Ps × Pf - C × Pt × Pf - V × Pd × Pf - D × Pf - F',
  3: 'Gate 3: ECV = S × Ps - C × Pt - V × Pd - D',
  4: 'Gate 4: ECV = S × Pc × Pv - C × Pv - V',
  5: 'Gate 5: ECV = S × Pc - C',
};
