import { AlertTriangle, CheckCircle, Info, MinusCircle, XCircle, type LucideIcon } from 'lucide-react';

/** A status's meaning. Danger is the destructive token; the rest are app/globals.css state tokens. */
export type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

interface ToneStyle {
  /** Every status carries an icon as well as a color (AGENTS.md). */
  Icon: LucideIcon;
  /** Text and icons on the card or page. */
  text: string;
  /** A pill or badge: a tinted surface with the tone's text. */
  pill: string;
  /** A callout panel: a tinted surface and border; its text stays the foreground. */
  callout: string;
  /** A left accent bar, as on KPI cards. */
  accent: string;
}

/**
 * One look per status, built on the state tokens, whose contrast app/__tests__/state-tone-contrast.test.ts
 * proves in both themes. A screen that shows a status reads it here instead of choosing palette classes
 * (app/__tests__/no-raw-palette.test.ts).
 */
export const STATUS_TONE: Record<StatusTone, ToneStyle> = {
  success: {
    Icon: CheckCircle,
    text: 'text-success',
    pill: 'bg-success/10 text-success',
    callout: 'border-success/40 bg-success/5',
    accent: 'border-l-success',
  },
  warning: {
    Icon: AlertTriangle,
    text: 'text-warning',
    pill: 'bg-warning/10 text-warning',
    callout: 'border-warning/40 bg-warning/5',
    accent: 'border-l-warning',
  },
  danger: {
    Icon: XCircle,
    text: 'text-destructive',
    pill: 'bg-destructive/10 text-destructive',
    callout: 'border-destructive/40 bg-destructive/5',
    accent: 'border-l-destructive',
  },
  info: {
    Icon: Info,
    text: 'text-info',
    pill: 'bg-info/10 text-info',
    callout: 'border-info/40 bg-info/5',
    accent: 'border-l-info',
  },
  neutral: {
    Icon: MinusCircle,
    text: 'text-muted-foreground',
    pill: 'bg-muted text-muted-foreground',
    callout: 'border-border bg-muted/50',
    accent: 'border-l-muted-foreground/40',
  },
};
