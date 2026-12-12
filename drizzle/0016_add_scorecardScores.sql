CREATE TABLE `scorecardScores` (
	`scorecardId` text NOT NULL,
	`raterId` text NOT NULL,
	`itemId` text NOT NULL,
	`score` integer NOT NULL,
	PRIMARY KEY(`scorecardId`, `raterId`, `itemId`),
	FOREIGN KEY (`scorecardId`) REFERENCES `scorecards`(`id`) ON UPDATE no action ON DELETE cascade
);
