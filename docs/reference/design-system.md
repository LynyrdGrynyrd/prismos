# Design system

One page: the tokens, the components to reach for, and the rules the tests hold. AGENTS.md ("UI rules" and "Charts") stays the rulebook; this page says where each rule lives in the code.

## Tokens

All colors are tokens in `app/globals.css`, with light and dark values. Dark applies on screen only; print always uses the light tokens.

| Use | Tokens | Classes |
|-|-|-|
| Surfaces and text | `--background`, `--card`, `--foreground`, `--muted`, `--muted-foreground`, `--border`, `--input`, `--ring` | `bg-card`, `text-muted-foreground`, ... |
| Brand and actions | `--primary` (navy; light navy in dark), `--accent` (amber), `--accent-ink` (amber as text) | `Button` variants, `text-primary`, `bg-primary/5` |
| Neutral surfaces and text | `--muted`, `--muted-foreground`, `--foreground`, `--border` | `bg-muted`, `text-muted-foreground` |
| Status | `--success`, `--warning`, `--info`, `--destructive` (danger) | through `STATUS_TONE`, below |
| Conditional Go | `--conditional` (teal), apart from Go and Recycle | `gate-review-meta.ts` |
| Chart marks only | `--viz-context`, `--viz-emphasis`, `--viz-warning`, `--viz-critical`, the innovation ramp | see AGENTS.md "Charts" |

The status tokens pass 4.5:1 as text on the card, the page and their `/5` and `/10` tints, and under their foreground as a fill, in both themes (`app/__tests__/state-tone-contrast.test.ts`).

Radii are `rounded-sm` to `rounded-xl` (6 to 16 px). Fonts: Inter for text, Playfair Display for h1 to h3 (`font-display`), with lining figures. An outline or ghost button hovers on `--muted`; amber (`--accent`) marks the item under the pointer in a menu.

## Status

A status takes its look from `STATUS_TONE` (`shared/components/status-tone.ts`): success, warning, danger, info or neutral, each with an icon and its text, pill, callout and accent classes. Never color alone: the icon or a word goes with the color.

- A status badge: `StatusBadge` (`shared/components/StatusBadge.tsx`). A project's status: `ProjectStatusBadge` (`modules/projects/ui/ProjectStatusBadge.tsx`), whose tone and icon come from `modules/projects/ui/status-tone.ts`, one icon per status.
- A KPI tile: `KpiCard` (`shared/components/KpiCard.tsx`) with a `tone`; neutral carries no status. Its hint says what the number rests on ("1 of 1 launch"), and a rate on fewer than `MIN_CASES` cases stays neutral (`modules/portfolio/model/rd-metrics.ts`).
- Gate decisions: `GATE_REVIEW_DECISION_META` (`modules/gates/ui/gate-review-meta.ts`).

No production file uses a raw palette class (`text-red-600`, `dark:bg-amber-950`, `bg-navy-800`): each token carries its own dark value and contrast check, so a raw class would need both by hand (`app/__tests__/no-raw-palette.test.ts`, `app/__tests__/state-tone-contrast.test.ts`).

## Components

| Need | Use |
|-|-|
| Page title (h1) | `PageHeader` |
| Section title (h2) | `SectionHeader` |
| A chart | `ChartFrame`, and `BarList` for bar lists |
| A filter toggle row | `FilterChip` in a `role="group"` |
| A field's error and required mark | `FieldError` and `RequiredMark` (`shared/components/FieldError.tsx`) |
| Money | `MoneyInput` |
| A 1-10 judgment | `ScoreButtonGroup` (never a slider) |
| One of a few choices, as buttons | `RadioPills` (`modules/gates/ui/RadioPills.tsx`) |
| A source | `CitationLink` |
| A term's definition | `Term`, or `TermText` for a sentence with abbreviations in it (`shared/components/Term.tsx`) |
| A failed page or section | `ErrorScreen`, `SectionErrorBoundary`, both with `CopyErrorDetails` |
| A wide table | `Table` with `scrollLabel` (a keyboard-scrollable region) |
| A confirm that deletes | `AlertDialogAction variant="destructive"` |
| A question before unsaved edits go | `DiscardDraftConfirm` (`shared/components/DiscardDraftConfirm.tsx`) |
| An empty value | `NO_VALUE` (`shared/lib/format-utils.ts`) |

Primitives come from shadcn/ui in `shared/ui/`; composites in `shared/components/`.

## Type

| Role | Recipe |
|-|-|
| Page title | `PageHeader` |
| Section title | `SectionHeader` |
| Eyebrow or card label | `text-xs font-semibold uppercase tracking-wide text-muted-foreground` |
| Big number | `text-3xl font-bold tabular-nums` |
| Body | `text-sm` |
| Captions and errors | `text-xs` |

Nothing below 12 px, and letter-spacing stays on Tailwind's scale (`app/__tests__/one-heading-rhythm.test.ts`).

## Spacing

The 4 px scale, in this rhythm: page sections `gap-6`, items in a section `gap-4`, `Card` content `p-6` (compact `p-4`), an inset panel `rounded-md border p-3`. New layouts use `flex` or `grid` with `gap`; `space-y` stays only in older code (AGENTS.md).

## High contrast

In forced colors (`app/globals.css`) the `--viz-*` tokens and the chart text become system colors, what is selected (`aria-pressed`, `aria-selected`, `aria-checked`, `aria-current`) fills with `Highlight`, and the focused control gets a 3 px outline. Say what is selected with those attributes and it works without more CSS (`e2e/navigation.spec.ts`).

## Motion

Animations come from `tw-animate-css` (`animate-in fade-in ...`). When the user asks for less motion, every animation ends at once (`app/globals.css`, `e2e/kpi-cards.spec.ts`).
