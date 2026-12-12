CREATE TABLE `scorecardRaters` (
	`id` text NOT NULL,
	`scorecardId` text NOT NULL,
	`name` text NOT NULL,
	`role` text NOT NULL,
	`scoredAt` text NOT NULL,
	`sortOrder` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`scorecardId`, `id`),
	FOREIGN KEY (`scorecardId`) REFERENCES `scorecards`(`id`) ON UPDATE no action ON DELETE cascade
);
