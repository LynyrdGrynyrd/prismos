-- X-04: an idea saved before this column is dated by its submission, so its creation date stops
-- changing on every read. One with no submission date is dated now, and that date becomes its
-- submission date too, which each read also made up.
ALTER TABLE `ideas` ADD `createdAt` integer;--> statement-breakpoint
UPDATE `ideas` SET `createdAt` = COALESCE(`submittedAt`, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER)) WHERE `createdAt` IS NULL;--> statement-breakpoint
UPDATE `ideas` SET `submittedAt` = `createdAt` WHERE `submittedAt` IS NULL;
