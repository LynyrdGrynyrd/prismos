import { auth } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { getTursoClient } from '@/repo/turso-client';
import { SEED_DATA } from '@/data/seed';

export async function POST() {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!process.env.TURSO_DATABASE_URL) {
    return NextResponse.json({ error: 'TURSO_DATABASE_URL is not set' }, { status: 400 });
  }

  const db = getTursoClient();

  // Run schema DDL
  const schemaPath = path.join(process.cwd(), 'repo', 'schema.sql');
  const schema = fs.readFileSync(schemaPath, 'utf-8');
  const statements = schema.split(';').map((s) => s.trim()).filter((s) => s.length > 0);
  for (const statement of statements) {
    await db.execute(statement);
  }

  // Check if already seeded
  const existing = await db.execute('SELECT COUNT(*) as count FROM projects');
  if (Number(existing.rows[0].count) > 0) {
    return NextResponse.json({ message: 'Database already seeded', seeded: false });
  }

  let count = 0;

  // Seed entity collections
  const collections: Array<{ table: string; items: Array<{ id: string }> }> = [
    { table: 'projects', items: SEED_DATA.projects },
    { table: 'ideas', items: SEED_DATA.ideas },
    { table: 'funding_opportunities', items: SEED_DATA.fundingOpportunities },
    { table: 'impact_entries', items: SEED_DATA.impactEntries },
    { table: 'gate_decisions', items: SEED_DATA.gateDecisions },
    { table: 'partners', items: SEED_DATA.partners },
  ];

  for (const { table, items } of collections) {
    for (const item of items) {
      await db.execute({
        sql: `INSERT INTO ${table} (id, data) VALUES (?, ?)`,
        args: [item.id, JSON.stringify(item)],
      });
      count++;
    }
  }

  // Seed portfolio config singleton
  await db.execute({
    sql: 'INSERT INTO portfolio_config (id, data) VALUES (?, ?)',
    args: ['singleton', JSON.stringify(SEED_DATA.portfolioConfig)],
  });
  count++;

  return NextResponse.json({ message: `Seeded ${count} entities`, seeded: true });
}
