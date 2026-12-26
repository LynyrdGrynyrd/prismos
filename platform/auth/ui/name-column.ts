/**
 * The first column of a Settings table. The name stays in view while a phone scrolls to the buttons of its
 * row, unless enlarged text would leave no room beside it. Give the table's wrapper `@container` for that,
 * and a `scroll-pl` that keeps a focused button out from under it.
 */
export const NAME_COLUMN = '@[15rem]:sticky left-0 z-10 bg-background';
