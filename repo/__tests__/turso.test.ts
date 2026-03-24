import { describe, it, expect, beforeEach } from 'vitest';
import { createClient } from '@libsql/client';
import fs from 'fs';
import path from 'path';

describe('Turso SQL Schema', () => {
  let client: Awaited<ReturnType<typeof createClient>>;
  const schemaPath = path.resolve(__dirname, '../schema.sql');
  const schema = fs.readFileSync(schemaPath, 'utf-8');

  beforeEach(async () => {
    // Create fresh in-memory database
    client = createClient({ url: ':memory:' });

    // Execute schema
    const statements = schema
      .split(';')
      .map((stmt) => stmt.trim())
      .filter((stmt) => stmt.length > 0);

    for (const statement of statements) {
      await client.execute(statement);
    }
  });

  describe('Schema Creation', () => {
    it('should create all 7 tables', async () => {
      const result = await client.execute(
        "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name"
      );

      const tableNames = result.rows.map((row) => row.name as string);

      const expectedTables = [
        'funding_opportunities',
        'gate_decisions',
        'ideas',
        'impact_entries',
        'partners',
        'portfolio_config',
        'projects',
      ];

      expect(tableNames).toEqual(expect.arrayContaining(expectedTables));
    });
  });

  describe('Projects Table CRUD', () => {
    it('should insert and retrieve a project', async () => {
      const projectId = 'test-project-1';
      const projectData = JSON.stringify({ name: 'Test Project', status: 'active' });

      await client.execute({
        sql: 'INSERT INTO projects (id, data) VALUES (?, ?)',
        args: [projectId, projectData],
      });

      const result = await client.execute({
        sql: 'SELECT id, data, created_at FROM projects WHERE id = ?',
        args: [projectId],
      });

      expect(result.rows).toHaveLength(1);
      const row = result.rows[0];
      expect(row.id).toBe(projectId);
      expect(row.data).toBe(projectData);

      const parsedData = JSON.parse(row.data as string);
      expect(parsedData.name).toBe('Test Project');
      expect(parsedData.status).toBe('active');
      expect(row.created_at).toBeDefined();
    });

    it('should update a project', async () => {
      const projectId = 'test-project-2';
      const initialData = JSON.stringify({ name: 'Initial', status: 'draft' });
      const updatedData = JSON.stringify({ name: 'Updated', status: 'active' });

      await client.execute({
        sql: 'INSERT INTO projects (id, data) VALUES (?, ?)',
        args: [projectId, initialData],
      });

      await client.execute({
        sql: 'UPDATE projects SET data = ? WHERE id = ?',
        args: [updatedData, projectId],
      });

      const result = await client.execute({
        sql: 'SELECT data FROM projects WHERE id = ?',
        args: [projectId],
      });

      expect(result.rows).toHaveLength(1);
      const parsedData = JSON.parse(result.rows[0].data as string);
      expect(parsedData.name).toBe('Updated');
      expect(parsedData.status).toBe('active');
    });

    it('should delete a project', async () => {
      const projectId = 'test-project-3';
      const projectData = JSON.stringify({ name: 'To Delete', status: 'draft' });

      await client.execute({
        sql: 'INSERT INTO projects (id, data) VALUES (?, ?)',
        args: [projectId, projectData],
      });

      let result = await client.execute({
        sql: 'SELECT id FROM projects WHERE id = ?',
        args: [projectId],
      });
      expect(result.rows).toHaveLength(1);

      await client.execute({
        sql: 'DELETE FROM projects WHERE id = ?',
        args: [projectId],
      });

      result = await client.execute({
        sql: 'SELECT id FROM projects WHERE id = ?',
        args: [projectId],
      });
      expect(result.rows).toHaveLength(0);
    });
  });

  describe('Portfolio Config Singleton', () => {
    it('should insert and retrieve portfolio config with singleton pattern', async () => {
      const configData = JSON.stringify({
        governance: { cycle: 'Annual' },
        kpis: { target: 'Sample portfolio' },
      });

      await client.execute({
        sql: 'INSERT INTO portfolio_config (id, data) VALUES (?, ?)',
        args: ['singleton', configData],
      });

      const result = await client.execute({
        sql: 'SELECT id, data, updated_at FROM portfolio_config WHERE id = ?',
        args: ['singleton'],
      });

      expect(result.rows).toHaveLength(1);
      const row = result.rows[0];
      expect(row.id).toBe('singleton');

      const parsedData = JSON.parse(row.data as string);
      expect(parsedData.governance.cycle).toBe('Annual');
      expect(row.updated_at).toBeDefined();
    });

    it('should update portfolio config data', async () => {
      const initialData = JSON.stringify({ version: 1, status: 'draft' });
      const updatedData = JSON.stringify({ version: 2, status: 'published' });

      await client.execute({
        sql: 'INSERT INTO portfolio_config (id, data) VALUES (?, ?)',
        args: ['singleton', initialData],
      });

      await client.execute({
        sql: 'UPDATE portfolio_config SET data = ? WHERE id = ?',
        args: [updatedData, 'singleton'],
      });

      const result = await client.execute({
        sql: 'SELECT data FROM portfolio_config WHERE id = ?',
        args: ['singleton'],
      });

      expect(result.rows).toHaveLength(1);
      const parsedData = JSON.parse(result.rows[0].data as string);
      expect(parsedData.version).toBe(2);
      expect(parsedData.status).toBe('published');
    });

    it('should maintain singleton constraint (only one row)', async () => {
      const data1 = JSON.stringify({ attempt: 1 });
      const data2 = JSON.stringify({ attempt: 2 });

      await client.execute({
        sql: 'INSERT INTO portfolio_config (id, data) VALUES (?, ?)',
        args: ['singleton', data1],
      });

      try {
        await client.execute({
          sql: 'INSERT INTO portfolio_config (id, data) VALUES (?, ?)',
          args: ['singleton', data2],
        });
      } catch (e) {
        expect(e).toBeDefined();
      }

      const result = await client.execute({
        sql: 'SELECT COUNT(*) as count FROM portfolio_config',
      });

      expect(result.rows[0].count).toBe(1);
    });
  });
});
