/** Keys of the DAL's settings store (`dal.settings`); server-safe, so the settings route reads them too. */

/** Demo data has been seeded once (composition/demo/seed.ts). */
export const DEMO_SEEDED_SETTING = 'prismos-demo-seeded';

/** This browser's data has been copied to the database, on a first DB-mode boot (migrate-localstorage.ts). */
export const MIGRATION_DONE_SETTING = 'prismos-migration-done';
