'use server';

import { z } from 'zod';
import { FundingOpportunitySchema } from '@/types/funding-opportunity';
import { GateDecisionSchema } from '@/types/gate-decision';
import { IdeaSchema } from '@/types/idea';
import { ImpactEntrySchema } from '@/types/impact';
import { PartnerSchema, PortfolioConfigSchema } from '@/types/portfolio';
import { ProjectSchema } from '@/types/project';
import { getTursoClient } from './turso-client';

type TimestampMode = 'createdAt-updatedAt' | 'timestamp' | 'none';

interface CollectionConfig {
  table: string;
  schema: z.ZodTypeAny;
  timestamps: TimestampMode;
}

const TABLE_CONFIG: Record<string, CollectionConfig> = {
  projects:             { table: 'projects',              schema: ProjectSchema,            timestamps: 'createdAt-updatedAt' },
  ideas:                { table: 'ideas',                 schema: IdeaSchema,               timestamps: 'timestamp'           },
  fundingOpportunities: { table: 'funding_opportunities', schema: FundingOpportunitySchema,  timestamps: 'createdAt-updatedAt' },
  impactEntries:        { table: 'impact_entries',        schema: ImpactEntrySchema,         timestamps: 'createdAt-updatedAt' },
  gateDecisions:        { table: 'gate_decisions',        schema: GateDecisionSchema,        timestamps: 'none'                },
  partners:             { table: 'partners',              schema: PartnerSchema,             timestamps: 'none'                },
};

function getConfig(collection: string): CollectionConfig {
  const config = TABLE_CONFIG[collection];
  if (!config) throw new Error(`Unknown collection: "${collection}". SQL injection prevention.`);
  return config;
}

export async function tursoList(collection: string): Promise<unknown[]> {
  const { table, schema } = getConfig(collection);
  const db = getTursoClient();
  const result = await db.execute(`SELECT data FROM ${table}`);
  return result.rows.map((row) => {
    const parsed = JSON.parse(row.data as string);
    return schema.parse(parsed);
  });
}

export async function tursoGet(collection: string, id: string): Promise<unknown | null> {
  const { table, schema } = getConfig(collection);
  const db = getTursoClient();
  const result = await db.execute({ sql: `SELECT data FROM ${table} WHERE id = ?`, args: [id] });
  if (result.rows.length === 0) return null;
  const parsed = JSON.parse(result.rows[0].data as string);
  return schema.parse(parsed);
}

export async function tursoCreate(collection: string, input: Record<string, unknown>): Promise<unknown> {
  const { table, schema, timestamps } = getConfig(collection);
  const db = getTursoClient();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  let entity: Record<string, unknown>;
  if (timestamps === 'createdAt-updatedAt') {
    entity = { ...input, id, createdAt: now, updatedAt: now };
  } else if (timestamps === 'timestamp') {
    entity = { ...input, id, timestamp: now };
  } else {
    entity = { ...input, id };
  }

  const validated = schema.parse(entity);
  const data = JSON.stringify(validated);

  await db.execute({ sql: `INSERT INTO ${table} (id, data) VALUES (?, ?)`, args: [id, data] });
  return validated;
}

export async function tursoUpdate(collection: string, id: string, patch: Record<string, unknown>): Promise<unknown> {
  const { table, schema, timestamps } = getConfig(collection);
  const db = getTursoClient();

  const existing = await tursoGet(collection, id);
  if (!existing) throw new Error(`Entity with id "${id}" not found in ${collection}`);

  const now = new Date().toISOString();
  let merged: Record<string, unknown>;
  if (timestamps === 'createdAt-updatedAt') {
    merged = { ...(existing as Record<string, unknown>), ...patch, updatedAt: now };
  } else {
    merged = { ...(existing as Record<string, unknown>), ...patch };
  }

  const validated = schema.parse(merged);
  const data = JSON.stringify(validated);

  if (timestamps === 'createdAt-updatedAt') {
    await db.execute({ sql: `UPDATE ${table} SET data = ?, updated_at = ? WHERE id = ?`, args: [data, now, id] });
  } else {
    await db.execute({ sql: `UPDATE ${table} SET data = ? WHERE id = ?`, args: [data, id] });
  }

  return validated;
}

export async function tursoDelete(collection: string, id: string): Promise<void> {
  const { table } = getConfig(collection);
  const db = getTursoClient();
  await db.execute({ sql: `DELETE FROM ${table} WHERE id = ?`, args: [id] });
}

export async function tursoPortfolioConfigGet(): Promise<unknown | null> {
  const db = getTursoClient();
  const result = await db.execute({ sql: `SELECT data FROM portfolio_config WHERE id = ?`, args: ['singleton'] });
  if (result.rows.length === 0) return null;
  const parsed = JSON.parse(result.rows[0].data as string);
  return PortfolioConfigSchema.parse(parsed);
}

export async function tursoPortfolioConfigUpdate(patch: Record<string, unknown>): Promise<unknown> {
  const db = getTursoClient();
  const existing = await tursoPortfolioConfigGet();
  const merged = { ...(existing as Record<string, unknown> ?? {}), ...patch };
  const validated = PortfolioConfigSchema.parse(merged);
  const data = JSON.stringify(validated);
  await db.execute({
    sql: `INSERT INTO portfolio_config (id, data) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data`,
    args: ['singleton', data],
  });
  return validated;
}
