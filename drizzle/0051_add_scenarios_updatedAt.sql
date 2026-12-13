-- X-04: a scenario saved before this column was last changed when it was created.
ALTER TABLE `scenarios` ADD `updatedAt` integer;--> statement-breakpoint
UPDATE `scenarios` SET `updatedAt` = COALESCE(`createdAt`, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER)) WHERE `updatedAt` IS NULL;
