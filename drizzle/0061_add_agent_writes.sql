CREATE TABLE `agentChanges` (
	`id` text PRIMARY KEY NOT NULL,
	`requestKey` text NOT NULL,
	`at` integer NOT NULL,
	`userId` text,
	`memberName` text NOT NULL,
	`tokenName` text NOT NULL,
	`tool` text NOT NULL,
	`recordId` text NOT NULL,
	`recordName` text NOT NULL,
	`changes` text NOT NULL,
	`undoneAt` integer,
	`undoneBy` text,
	FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `agentChanges_requestKey_unique` ON `agentChanges` (`requestKey`);--> statement-breakpoint
ALTER TABLE `apiTokens` ADD `mayWrite` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `ideas` ADD `agent` text;