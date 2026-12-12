-- S-04: OKRs that portfolio settings held before objectives were records become objectives and key
-- results, converted as objectivesFromLegacyOkrs (modules/strategy/model/objectives.ts) converts them.
-- Each objective keeps its id, so projects' okrIds still match; a blank objective takes its id as its
-- title, or "Objective <n>"; blank key results are dropped and the rest numbered <okrId>-kr-1, -kr-2.
-- An OKR already stored as an objective (a move that stopped part-way) is not added again. Settings
-- that are not JSON stay as they are: the server DAL cannot read them either.
INSERT INTO `objectives` (`id`, `portfolioId`, `title`, `owner`, `period`, `sortOrder`, `createdAt`, `updatedAt`)
SELECT
  json_extract(o.value, '$.id'),
  p.`id`,
  coalesce(
    nullif(trim(json_extract(o.value, '$.objective'), ' ' || char(9, 10, 13)), ''),
    nullif(trim(json_extract(o.value, '$.id'), ' ' || char(9, 10, 13)), ''),
    'Objective ' || (o.key + 1)
  ),
  '',
  '',
  o.key,
  CAST(strftime('%s', 'now') AS INTEGER) * 1000,
  CAST(strftime('%s', 'now') AS INTEGER) * 1000
FROM `portfolios` p, json_each(p.`settings`, '$.okrs') o
WHERE json_valid(p.`settings`) AND json_type(p.`settings`, '$.okrs') = 'array'
ON CONFLICT (`id`) DO NOTHING;--> statement-breakpoint
INSERT INTO `keyResults` (`id`, `objectiveId`, `title`, `unit`, `baseline`, `target`, `current`, `dueDate`, `sortOrder`)
SELECT
  okr.`id` || '-kr-' || row_number() OVER (PARTITION BY okr.`id` ORDER BY kr.key),
  okr.`id`,
  trim(kr.value, ' ' || char(9, 10, 13)),
  '',
  NULL,
  NULL,
  NULL,
  NULL,
  row_number() OVER (PARTITION BY okr.`id` ORDER BY kr.key) - 1
FROM (
  SELECT json_extract(o.value, '$.id') AS `id`, o.value AS `okr`
  FROM `portfolios` p, json_each(p.`settings`, '$.okrs') o
  WHERE json_valid(p.`settings`) AND json_type(p.`settings`, '$.okrs') = 'array'
) okr, json_each(okr.`okr`, '$.keyResults') kr
WHERE trim(kr.value, ' ' || char(9, 10, 13)) <> ''
  AND NOT EXISTS (SELECT 1 FROM `keyResults` k WHERE k.`objectiveId` = okr.`id`)
ON CONFLICT DO NOTHING;--> statement-breakpoint
UPDATE `portfolios` SET `settings` = json_remove(`settings`, '$.okrs')
WHERE json_valid(`settings`) AND json_type(`settings`, '$.okrs') IS NOT NULL;
