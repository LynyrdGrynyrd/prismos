CREATE TABLE `keyResults` (
	`id` text NOT NULL,
	`objectiveId` text NOT NULL,
	`title` text NOT NULL,
	`unit` text DEFAULT '' NOT NULL,
	`baseline` real,
	`target` real,
	`current` real,
	`dueDate` text,
	`sortOrder` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`objectiveId`, `id`),
	FOREIGN KEY (`objectiveId`) REFERENCES `objectives`(`id`) ON UPDATE no action ON DELETE cascade
);
