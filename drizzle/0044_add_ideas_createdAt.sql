-- X-04: an idea saved before this column is dated by its submission (now, when it has none), so its
-- creation date stops changing on every read.
ALTER TABLE `ideas` ADD `createdAt` integer;--> statement-breakpoint
UPDATE `ideas` SET `createdAt` = COALESCE(`submittedAt`, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER)) WHERE `createdAt` IS NULL;
