CREATE TABLE `objectives` (
	`id` text PRIMARY KEY NOT NULL,
	`portfolioId` text NOT NULL,
	`title` text NOT NULL,
	`owner` text DEFAULT '' NOT NULL,
	`period` text DEFAULT '' NOT NULL,
	`sortOrder` integer DEFAULT 0 NOT NULL,
	`createdAt` integer,
	`updatedAt` integer
);
