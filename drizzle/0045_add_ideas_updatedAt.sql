-- X-04: an idea saved before this column was last changed when it was created.
ALTER TABLE `ideas` ADD `updatedAt` integer;--> statement-breakpoint
UPDATE `ideas` SET `updatedAt` = `createdAt` WHERE `updatedAt` IS NULL;
