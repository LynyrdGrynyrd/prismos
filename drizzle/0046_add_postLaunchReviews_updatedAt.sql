-- X-04: a review saved before this column was last changed when it was created. One with no creation
-- date is dated now, and one with no review date takes its creation date: each read made them up.
ALTER TABLE `postLaunchReviews` ADD `updatedAt` integer;--> statement-breakpoint
UPDATE `postLaunchReviews` SET `createdAt` = CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) WHERE `createdAt` IS NULL;--> statement-breakpoint
UPDATE `postLaunchReviews` SET `updatedAt` = `createdAt` WHERE `updatedAt` IS NULL;--> statement-breakpoint
UPDATE `postLaunchReviews` SET `reviewDate` = strftime('%Y-%m-%dT%H:%M:%fZ', `createdAt` / 1000.0, 'unixepoch') WHERE `reviewDate` IS NULL;
