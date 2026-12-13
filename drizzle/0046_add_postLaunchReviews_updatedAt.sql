-- X-04: a review saved before this column was last changed when it was created.
ALTER TABLE `postLaunchReviews` ADD `updatedAt` integer;--> statement-breakpoint
UPDATE `postLaunchReviews` SET `updatedAt` = COALESCE(`createdAt`, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER)) WHERE `updatedAt` IS NULL;
