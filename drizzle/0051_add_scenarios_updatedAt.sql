-- X-04: a scenario saved before this column was last changed when it was created. One with no creation
-- date is dated now: each read made it up.
ALTER TABLE `scenarios` ADD `updatedAt` integer;--> statement-breakpoint
UPDATE `scenarios` SET `createdAt` = CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) WHERE `createdAt` IS NULL;--> statement-breakpoint
UPDATE `scenarios` SET `updatedAt` = `createdAt` WHERE `updatedAt` IS NULL;
