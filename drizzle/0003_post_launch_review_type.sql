ALTER TABLE `postLaunchReviews` ADD `reviewType` text;--> statement-breakpoint
-- G-06: a review saved before the column counts as Final when its project is completed, else Initial,
-- as withReviewType (modules/gates/model/post-launch-review.ts) reads it.
UPDATE `postLaunchReviews` SET `reviewType` = CASE
  WHEN EXISTS (SELECT 1 FROM `projects` WHERE `projects`.`id` = `postLaunchReviews`.`projectId` AND `projects`.`status` = 'completed')
  THEN 'final' ELSE 'initial' END
WHERE `reviewType` IS NULL;
