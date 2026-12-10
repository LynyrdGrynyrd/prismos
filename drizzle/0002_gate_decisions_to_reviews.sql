ALTER TABLE `gateReviews` ADD `minutesSummary` text;--> statement-breakpoint
ALTER TABLE `gateReviews` ADD `mustMeet` text;--> statement-breakpoint
ALTER TABLE `gateReviews` ADD `shouldMeet` text;--> statement-breakpoint
ALTER TABLE `gateReviews` ADD `resourcesCommitted` integer;--> statement-breakpoint
ALTER TABLE `gateReviews` ADD `committedFtes` real;--> statement-breakpoint
ALTER TABLE `gateReviews` ADD `committedBudget` real;--> statement-breakpoint
ALTER TABLE `gateReviews` ADD `decidedBy` text;--> statement-breakpoint
ALTER TABLE `gateReviews` ADD `prismEvaluationId` text;--> statement-breakpoint
ALTER TABLE `gateReviews` ADD `beforeState` text;--> statement-breakpoint
ALTER TABLE `gateReviews` ADD `afterState` text;--> statement-breakpoint
ALTER TABLE `gateReviews` ADD `nextGateDate` text;--> statement-breakpoint
ALTER TABLE `gateReviews` ADD `snapshot` text;--> statement-breakpoint
ALTER TABLE `gateReviews` ADD `updatedAt` integer;--> statement-breakpoint
-- G-01: rows written before the column existed take their creation time.
UPDATE `gateReviews` SET `updatedAt` = `createdAt` WHERE `updatedAt` IS NULL;--> statement-breakpoint
-- G-01: each legacy project gate decision becomes a gate review, mapped as fromLegacyGateDecision
-- (modules/gates/model/legacy-gate-decision.ts) maps it. Two copies of one decision (same id) add one
-- review; a date strftime cannot read dates the review at the epoch, so it never counts as the latest;
-- unreadable JSON or a decision missing a required value stops the migration instead of being dropped.
INSERT INTO `gateReviews` (
  `id`, `projectId`, `gateNumber`, `decision`, `rationale`, `reviewDate`, `attendees`, `deliverables`,
  `mustMeet`, `shouldMeet`, `resourcesCommitted`, `committedFtes`, `committedBudget`, `decidedBy`,
  `prismEvaluationId`, `snapshot`, `createdAt`, `updatedAt`
)
SELECT
  'gr-legacy-' || p.`id` || '-' || json_extract(d.value, '$.id'),
  p.`id`,
  json_extract(d.value, '$.gate'),
  json_extract(d.value, '$.decision'),
  CASE
    WHEN trim(coalesce(json_extract(d.value, '$.notes'), ''), ' ' || char(9, 10, 13)) = ''
      THEN upper(substr(json_extract(d.value, '$.decision'), 1, 1)) || substr(json_extract(d.value, '$.decision'), 2)
    ELSE json_extract(d.value, '$.notes')
  END,
  json_extract(d.value, '$.date'),
  '[]',
  '[]',
  json_extract(d.value, '$.mustMeetCriteria'),
  json_extract(d.value, '$.shouldMeetCriteria'),
  json_extract(d.value, '$.resourcesCommitted'),
  json_extract(d.value, '$.committedFTEs'),
  json_extract(d.value, '$.committedBudget'),
  json_extract(d.value, '$.decidedBy'),
  json_extract(d.value, '$.prismEvaluationId'),
  CASE WHEN json_type(d.value, '$.ecvSnapshot') = 'object' THEN json_set(
    json_extract(d.value, '$.ecvSnapshot'),
    '$.ps', json('null'), '$.prismScore', json('null'), '$.pi', json('null'), '$.resourcesRemaining', json('null')
  ) END,
  coalesce(CAST(strftime('%s', json_extract(d.value, '$.date')) AS INTEGER) * 1000, 0),
  coalesce(CAST(strftime('%s', json_extract(d.value, '$.date')) AS INTEGER) * 1000, 0)
FROM `projects` p, json_each(p.`gateDecisions`) d
WHERE true
ON CONFLICT (`id`) DO NOTHING;--> statement-breakpoint
ALTER TABLE `projects` DROP COLUMN `gateDecisions`;