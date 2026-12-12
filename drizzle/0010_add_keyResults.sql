CREATE TABLE `keyResults` (
	`id` text PRIMARY KEY NOT NULL,
	`objectiveId` text NOT NULL,
	`title` text NOT NULL,
	`unit` text DEFAULT '' NOT NULL,
	`baseline` real,
	`target` real,
	`current` real,
	`dueDate` text,
	`sortOrder` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`objectiveId`) REFERENCES `objectives`(`id`) ON UPDATE no action ON DELETE cascade
);
