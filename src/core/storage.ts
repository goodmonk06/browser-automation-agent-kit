import Database from 'better-sqlite3';
import path from 'path';
import { AgentRun, AgentRunStatus } from './types';
import { logger } from './logger';
import { v4 as uuidv4 } from 'uuid';

/**
 * Storage layer for agent runs using SQLite
 */
export class AgentRunStorage {
  private db: Database.Database;

  constructor(dbPath?: string) {
    const resolvedPath = dbPath || process.env.DATABASE_PATH || path.join(process.cwd(), 'agent-runs.sqlite');
    logger.info(`Initializing database at ${resolvedPath}`);

    this.db = new Database(resolvedPath);
    this.initializeSchema();
  }

  /**
   * Initialize database schema
   */
  private initializeSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS agent_runs (
        id TEXT PRIMARY KEY,
        agent_name TEXT NOT NULL,
        args_json TEXT NOT NULL,
        status TEXT NOT NULL,
        logs TEXT NOT NULL DEFAULT '',
        result TEXT,
        error TEXT,
        started_at TEXT NOT NULL,
        finished_at TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_agent_name ON agent_runs(agent_name);
      CREATE INDEX IF NOT EXISTS idx_status ON agent_runs(status);
      CREATE INDEX IF NOT EXISTS idx_started_at ON agent_runs(started_at);
    `);

    logger.info('Database schema initialized');
  }

  /**
   * Create a new agent run record
   */
  createRun(agentName: string, args: Record<string, any>): AgentRun {
    const id = uuidv4();
    const now = new Date();

    const run: AgentRun = {
      id,
      agentName,
      argsJson: JSON.stringify(args),
      status: AgentRunStatus.PENDING,
      logs: '',
      startedAt: now
    };

    const stmt = this.db.prepare(`
      INSERT INTO agent_runs (id, agent_name, args_json, status, logs, started_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      run.id,
      run.agentName,
      run.argsJson,
      run.status,
      run.logs,
      run.startedAt.toISOString()
    );

    logger.info(`Created agent run ${id} for agent ${agentName}`);
    return run;
  }

  /**
   * Update an existing agent run
   */
  updateRun(id: string, updates: Partial<AgentRun>): void {
    const fields: string[] = [];
    const values: any[] = [];

    if (updates.status) {
      fields.push('status = ?');
      values.push(updates.status);
    }

    if (updates.logs !== undefined) {
      fields.push('logs = ?');
      values.push(updates.logs);
    }

    if (updates.result !== undefined) {
      fields.push('result = ?');
      values.push(updates.result);
    }

    if (updates.error !== undefined) {
      fields.push('error = ?');
      values.push(updates.error);
    }

    if (updates.finishedAt) {
      fields.push('finished_at = ?');
      values.push(updates.finishedAt.toISOString());
    }

    if (fields.length === 0) {
      return;
    }

    values.push(id);

    const stmt = this.db.prepare(`
      UPDATE agent_runs
      SET ${fields.join(', ')}
      WHERE id = ?
    `);

    stmt.run(...values);
    logger.debug(`Updated agent run ${id}`);
  }

  /**
   * Get an agent run by ID
   */
  getRun(id: string): AgentRun | null {
    const stmt = this.db.prepare(`
      SELECT * FROM agent_runs WHERE id = ?
    `);

    const row = stmt.get(id) as any;
    return row ? this.rowToAgentRun(row) : null;
  }

  /**
   * Get all agent runs, optionally filtered by agent name
   */
  getAllRuns(agentName?: string, limit = 100): AgentRun[] {
    let query = 'SELECT * FROM agent_runs';
    const params: any[] = [];

    if (agentName) {
      query += ' WHERE agent_name = ?';
      params.push(agentName);
    }

    query += ' ORDER BY started_at DESC LIMIT ?';
    params.push(limit);

    const stmt = this.db.prepare(query);
    const rows = stmt.all(...params) as any[];

    return rows.map(row => this.rowToAgentRun(row));
  }

  /**
   * Get runs by status
   */
  getRunsByStatus(status: AgentRunStatus, limit = 100): AgentRun[] {
    const stmt = this.db.prepare(`
      SELECT * FROM agent_runs
      WHERE status = ?
      ORDER BY started_at DESC
      LIMIT ?
    `);

    const rows = stmt.all(status, limit) as any[];
    return rows.map(row => this.rowToAgentRun(row));
  }

  /**
   * Convert database row to AgentRun object
   */
  private rowToAgentRun(row: any): AgentRun {
    return {
      id: row.id,
      agentName: row.agent_name,
      argsJson: row.args_json,
      status: row.status as AgentRunStatus,
      logs: row.logs,
      result: row.result,
      error: row.error,
      startedAt: new Date(row.started_at),
      finishedAt: row.finished_at ? new Date(row.finished_at) : undefined
    };
  }

  /**
   * Close the database connection
   */
  close(): void {
    this.db.close();
    logger.info('Database connection closed');
  }

  /**
   * Get statistics about agent runs
   */
  getStats(): {
    total: number;
    byStatus: Record<string, number>;
    byAgent: Record<string, number>;
  } {
    const total = (this.db.prepare('SELECT COUNT(*) as count FROM agent_runs').get() as any).count;

    const byStatusRows = this.db.prepare(`
      SELECT status, COUNT(*) as count
      FROM agent_runs
      GROUP BY status
    `).all() as any[];

    const byAgentRows = this.db.prepare(`
      SELECT agent_name, COUNT(*) as count
      FROM agent_runs
      GROUP BY agent_name
    `).all() as any[];

    const byStatus: Record<string, number> = {};
    byStatusRows.forEach(row => {
      byStatus[row.status] = row.count;
    });

    const byAgent: Record<string, number> = {};
    byAgentRows.forEach(row => {
      byAgent[row.agent_name] = row.count;
    });

    return { total, byStatus, byAgent };
  }
}

/**
 * Global storage instance
 */
export const storage = new AgentRunStorage();
