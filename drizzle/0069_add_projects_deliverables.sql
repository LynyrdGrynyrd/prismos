ALTER TABLE `projects` ADD `deliverables` text;
--> statement-breakpoint
DROP TRIGGER IF EXISTS audit_projects_update;
--> statement-breakpoint
CREATE TRIGGER audit_projects_update AFTER UPDATE ON [projects]
BEGIN
  INSERT INTO auditEvents (at, actor, entity, recordId, action, fields)
  VALUES (CAST(unixepoch('subsec') * 1000 AS INTEGER), coalesce((SELECT actor FROM auditContext WHERE id = 1), 'system'),
    'projects', NEW.[id], 'update', rtrim(
    CASE WHEN OLD.[id] IS NOT NEW.[id] THEN 'id,' ELSE '' END ||
    CASE WHEN OLD.[portfolioId] IS NOT NEW.[portfolioId] THEN 'portfolioId,' ELSE '' END ||
    CASE WHEN OLD.[name] IS NOT NEW.[name] THEN 'name,' ELSE '' END ||
    CASE WHEN OLD.[description] IS NOT NEW.[description] THEN 'description,' ELSE '' END ||
    CASE WHEN OLD.[status] IS NOT NEW.[status] THEN 'status,' ELSE '' END ||
    CASE WHEN OLD.[stage] IS NOT NEW.[stage] THEN 'stage,' ELSE '' END ||
    CASE WHEN OLD.[processVariant] IS NOT NEW.[processVariant] THEN 'processVariant,' ELSE '' END ||
    CASE WHEN OLD.[trackType] IS NOT NEW.[trackType] THEN 'trackType,' ELSE '' END ||
    CASE WHEN OLD.[trl] IS NOT NEW.[trl] THEN 'trl,' ELSE '' END ||
    CASE WHEN OLD.[innovationType] IS NOT NEW.[innovationType] THEN 'innovationType,' ELSE '' END ||
    CASE WHEN OLD.[gateNumber] IS NOT NEW.[gateNumber] THEN 'gateNumber,' ELSE '' END ||
    CASE WHEN OLD.[financials] IS NOT NEW.[financials] THEN 'financials,' ELSE '' END ||
    CASE WHEN OLD.[prismEvaluations] IS NOT NEW.[prismEvaluations] THEN 'prismEvaluations,' ELSE '' END ||
    CASE WHEN OLD.[canvas] IS NOT NEW.[canvas] THEN 'canvas,' ELSE '' END ||
    CASE WHEN OLD.[team] IS NOT NEW.[team] THEN 'team,' ELSE '' END ||
    CASE WHEN OLD.[tags] IS NOT NEW.[tags] THEN 'tags,' ELSE '' END ||
    CASE WHEN OLD.[gateReviewRequestedAt] IS NOT NEW.[gateReviewRequestedAt] THEN 'gateReviewRequestedAt,' ELSE '' END ||
    CASE WHEN OLD.[lcaStatus] IS NOT NEW.[lcaStatus] THEN 'lcaStatus,' ELSE '' END ||
    CASE WHEN OLD.[okrIds] IS NOT NEW.[okrIds] THEN 'okrIds,' ELSE '' END ||
    CASE WHEN OLD.[keyResultIds] IS NOT NEW.[keyResultIds] THEN 'keyResultIds,' ELSE '' END ||
    CASE WHEN OLD.[killedAt] IS NOT NEW.[killedAt] THEN 'killedAt,' ELSE '' END ||
    CASE WHEN OLD.[killReason] IS NOT NEW.[killReason] THEN 'killReason,' ELSE '' END ||
    CASE WHEN OLD.[completedAt] IS NOT NEW.[completedAt] THEN 'completedAt,' ELSE '' END ||
    CASE WHEN OLD.[sponsor] IS NOT NEW.[sponsor] THEN 'sponsor,' ELSE '' END ||
    CASE WHEN OLD.[lead] IS NOT NEW.[lead] THEN 'lead,' ELSE '' END ||
    CASE WHEN OLD.[stakeholders] IS NOT NEW.[stakeholders] THEN 'stakeholders,' ELSE '' END ||
    CASE WHEN OLD.[vocEvidenceNotes] IS NOT NEW.[vocEvidenceNotes] THEN 'vocEvidenceNotes,' ELSE '' END ||
    CASE WHEN OLD.[technologyNewness] IS NOT NEW.[technologyNewness] THEN 'technologyNewness,' ELSE '' END ||
    CASE WHEN OLD.[marketNewness] IS NOT NEW.[marketNewness] THEN 'marketNewness,' ELSE '' END ||
    CASE WHEN OLD.[startDate] IS NOT NEW.[startDate] THEN 'startDate,' ELSE '' END ||
    CASE WHEN OLD.[stageChangedAt] IS NOT NEW.[stageChangedAt] THEN 'stageChangedAt,' ELSE '' END ||
    CASE WHEN OLD.[nextGateDate] IS NOT NEW.[nextGateDate] THEN 'nextGateDate,' ELSE '' END ||
    CASE WHEN OLD.[targetLaunchDate] IS NOT NEW.[targetLaunchDate] THEN 'targetLaunchDate,' ELSE '' END ||
    CASE WHEN OLD.[actualLaunchDate] IS NOT NEW.[actualLaunchDate] THEN 'actualLaunchDate,' ELSE '' END ||
    CASE WHEN OLD.[projectedGateDates] IS NOT NEW.[projectedGateDates] THEN 'projectedGateDates,' ELSE '' END ||
    CASE WHEN OLD.[hitRateMet] IS NOT NEW.[hitRateMet] THEN 'hitRateMet,' ELSE '' END ||
    CASE WHEN OLD.[postLaunchReviewComplete] IS NOT NEW.[postLaunchReviewComplete] THEN 'postLaunchReviewComplete,' ELSE '' END ||
    CASE WHEN OLD.[charter] IS NOT NEW.[charter] THEN 'charter,' ELSE '' END ||
    CASE WHEN OLD.[customerQualifications] IS NOT NEW.[customerQualifications] THEN 'customerQualifications,' ELSE '' END ||
    CASE WHEN OLD.[risks] IS NOT NEW.[risks] THEN 'risks,' ELSE '' END ||
    CASE WHEN OLD.[assumptions] IS NOT NEW.[assumptions] THEN 'assumptions,' ELSE '' END ||
    CASE WHEN OLD.[gateDiscussion] IS NOT NEW.[gateDiscussion] THEN 'gateDiscussion,' ELSE '' END ||
    CASE WHEN OLD.[deliverables] IS NOT NEW.[deliverables] THEN 'deliverables,' ELSE '' END ||
    CASE WHEN OLD.[mrl] IS NOT NEW.[mrl] THEN 'mrl,' ELSE '' END ||
    CASE WHEN OLD.[scaleUpStage] IS NOT NEW.[scaleUpStage] THEN 'scaleUpStage,' ELSE '' END ||
    CASE WHEN OLD.[endMarkets] IS NOT NEW.[endMarkets] THEN 'endMarkets,' ELSE '' END ||
    CASE WHEN OLD.[sustainability] IS NOT NEW.[sustainability] THEN 'sustainability,' ELSE '' END ||
    CASE WHEN OLD.[createdAt] IS NOT NEW.[createdAt] THEN 'createdAt,' ELSE '' END, ','));
END;
