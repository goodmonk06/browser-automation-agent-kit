import Database from 'better-sqlite3';
import path from 'path';
import {
  AgentRun,
  AgentRunStatus,
  AgentSchedule,
  Tag,
  AgentTemplate,
  NotificationConfig
} from './types';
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
        schedule_id TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_agent_name ON agent_runs(agent_name);
      CREATE INDEX IF NOT EXISTS idx_status ON agent_runs(status);
      CREATE INDEX IF NOT EXISTS idx_started_at ON agent_runs(started_at);
      CREATE INDEX IF NOT EXISTS idx_schedule_id ON agent_runs(schedule_id);

      CREATE TABLE IF NOT EXISTS schedules (
        id TEXT PRIMARY KEY,
        agent_name TEXT NOT NULL,
        name TEXT NOT NULL,
        description TEXT,
        cron_expression TEXT NOT NULL,
        timezone TEXT NOT NULL DEFAULT 'UTC',
        args_json TEXT NOT NULL,
        enabled INTEGER NOT NULL DEFAULT 1,
        last_run_at TEXT,
        next_run_at TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_schedules_enabled ON schedules(enabled);
      CREATE INDEX IF NOT EXISTS idx_schedules_next_run ON schedules(next_run_at);

      CREATE TABLE IF NOT EXISTS tags (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL UNIQUE,
        color TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS agent_templates (
        id TEXT PRIMARY KEY,
        agent_name TEXT NOT NULL,
        name TEXT NOT NULL,
        description TEXT NOT NULL,
        args_json TEXT NOT NULL,
        tags TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_templates_agent ON agent_templates(agent_name);

      CREATE TABLE IF NOT EXISTS notifications (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        type TEXT NOT NULL,
        config TEXT NOT NULL,
        events TEXT NOT NULL,
        enabled INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_notifications_enabled ON notifications(enabled);

      CREATE TABLE IF NOT EXISTS run_tags (
        run_id TEXT NOT NULL,
        tag_id TEXT NOT NULL,
        PRIMARY KEY (run_id, tag_id),
        FOREIGN KEY (run_id) REFERENCES agent_runs(id),
        FOREIGN KEY (tag_id) REFERENCES tags(id)
      );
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

  // ==================== Schedule Methods ====================

  /**
   * Create a new schedule
   */
  createSchedule(data: Omit<AgentSchedule, 'id' | 'createdAt' | 'updatedAt'>): AgentSchedule {
    const id = uuidv4();
    const now = new Date();

    const stmt = this.db.prepare(`
      INSERT INTO schedules (id, agent_name, name, description, cron_expression, timezone, args_json, enabled, last_run_at, next_run_at, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      id,
      data.agentName,
      data.name,
      data.description || null,
      data.cronExpression,
      data.timezone,
      data.argsJson,
      data.enabled ? 1 : 0,
      data.lastRunAt?.toISOString() || null,
      data.nextRunAt?.toISOString() || null,
      now.toISOString(),
      now.toISOString()
    );

    logger.info(`Created schedule ${id} for agent ${data.agentName}`);
    return { id, ...data, createdAt: now, updatedAt: now };
  }

  /**
   * Get schedule by ID
   */
  getSchedule(id: string): AgentSchedule | null {
    const stmt = this.db.prepare('SELECT * FROM schedules WHERE id = ?');
    const row = stmt.get(id) as any;
    return row ? this.rowToSchedule(row) : null;
  }

  /**
   * Get all schedules
   */
  getAllSchedules(enabledOnly = false): AgentSchedule[] {
    let query = 'SELECT * FROM schedules';
    if (enabledOnly) {
      query += ' WHERE enabled = 1';
    }
    query += ' ORDER BY created_at DESC';

    const stmt = this.db.prepare(query);
    const rows = stmt.all() as any[];
    return rows.map(row => this.rowToSchedule(row));
  }

  /**
   * Update schedule
   */
  updateSchedule(id: string, updates: Partial<AgentSchedule>): void {
    const fields: string[] = ['updated_at = ?'];
    const values: any[] = [new Date().toISOString()];

    if (updates.name) {
      fields.push('name = ?');
      values.push(updates.name);
    }
    if (updates.description !== undefined) {
      fields.push('description = ?');
      values.push(updates.description);
    }
    if (updates.cronExpression) {
      fields.push('cron_expression = ?');
      values.push(updates.cronExpression);
    }
    if (updates.enabled !== undefined) {
      fields.push('enabled = ?');
      values.push(updates.enabled ? 1 : 0);
    }
    if (updates.lastRunAt) {
      fields.push('last_run_at = ?');
      values.push(updates.lastRunAt.toISOString());
    }
    if (updates.nextRunAt) {
      fields.push('next_run_at = ?');
      values.push(updates.nextRunAt.toISOString());
    }

    values.push(id);
    const stmt = this.db.prepare(`UPDATE schedules SET ${fields.join(', ')} WHERE id = ?`);
    stmt.run(...values);
  }

  /**
   * Delete schedule
   */
  deleteSchedule(id: string): boolean {
    const stmt = this.db.prepare('DELETE FROM schedules WHERE id = ?');
    const result = stmt.run(id);
    return result.changes > 0;
  }

  private rowToSchedule(row: any): AgentSchedule {
    return {
      id: row.id,
      agentName: row.agent_name,
      name: row.name,
      description: row.description,
      cronExpression: row.cron_expression,
      timezone: row.timezone,
      argsJson: row.args_json,
      enabled: row.enabled === 1,
      lastRunAt: row.last_run_at ? new Date(row.last_run_at) : undefined,
      nextRunAt: row.next_run_at ? new Date(row.next_run_at) : undefined,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at)
    };
  }

  // ==================== Tag Methods ====================

  /**
   * Create a tag
   */
  createTag(name: string, color?: string): Tag {
    const id = uuidv4();
    const now = new Date();

    const stmt = this.db.prepare('INSERT INTO tags (id, name, color, created_at) VALUES (?, ?, ?, ?)');
    stmt.run(id, name, color || null, now.toISOString());

    logger.info(`Created tag: ${name}`);
    return { id, name, color, createdAt: now };
  }

  /**
   * Get all tags
   */
  getAllTags(): Tag[] {
    const stmt = this.db.prepare('SELECT * FROM tags ORDER BY name');
    const rows = stmt.all() as any[];
    return rows.map(row => ({
      id: row.id,
      name: row.name,
      color: row.color,
      createdAt: new Date(row.created_at)
    }));
  }

  /**
   * Delete tag
   */
  deleteTag(id: string): boolean {
    const stmt = this.db.prepare('DELETE FROM tags WHERE id = ?');
    const result = stmt.run(id);
    return result.changes > 0;
  }

  // ==================== Template Methods ====================

  /**
   * Create an agent template
   */
  createTemplate(data: Omit<AgentTemplate, 'id' | 'createdAt' | 'updatedAt'>): AgentTemplate {
    const id = uuidv4();
    const now = new Date();

    const stmt = this.db.prepare(`
      INSERT INTO agent_templates (id, agent_name, name, description, args_json, tags, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      id,
      data.agentName,
      data.name,
      data.description,
      data.argsJson,
      JSON.stringify(data.tags),
      now.toISOString(),
      now.toISOString()
    );

    logger.info(`Created template ${id}: ${data.name}`);
    return { id, ...data, createdAt: now, updatedAt: now };
  }

  /**
   * Get all templates
   */
  getAllTemplates(agentName?: string): AgentTemplate[] {
    let query = 'SELECT * FROM agent_templates';
    const params: any[] = [];

    if (agentName) {
      query += ' WHERE agent_name = ?';
      params.push(agentName);
    }

    query += ' ORDER BY created_at DESC';

    const stmt = this.db.prepare(query);
    const rows = stmt.all(...params) as any[];
    return rows.map(row => ({
      id: row.id,
      agentName: row.agent_name,
      name: row.name,
      description: row.description,
      argsJson: row.args_json,
      tags: JSON.parse(row.tags),
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at)
    }));
  }

  /**
   * Get template by ID
   */
  getTemplate(id: string): AgentTemplate | null {
    const stmt = this.db.prepare('SELECT * FROM agent_templates WHERE id = ?');
    const row = stmt.get(id) as any;
    if (!row) return null;

    return {
      id: row.id,
      agentName: row.agent_name,
      name: row.name,
      description: row.description,
      argsJson: row.args_json,
      tags: JSON.parse(row.tags),
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at)
    };
  }

  /**
   * Delete template
   */
  deleteTemplate(id: string): boolean {
    const stmt = this.db.prepare('DELETE FROM agent_templates WHERE id = ?');
    const result = stmt.run(id);
    return result.changes > 0;
  }

  // ==================== Notification Methods ====================

  /**
   * Create notification config
   */
  createNotification(data: Omit<NotificationConfig, 'id' | 'createdAt'>): NotificationConfig {
    const id = uuidv4();
    const now = new Date();

    const stmt = this.db.prepare(`
      INSERT INTO notifications (id, name, type, config, events, enabled, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      id,
      data.name,
      data.type,
      data.config,
      JSON.stringify(data.events),
      data.enabled ? 1 : 0,
      now.toISOString()
    );

    logger.info(`Created notification ${id}: ${data.name}`);
    return { id, ...data, createdAt: now };
  }

  /**
   * Get all notifications
   */
  getAllNotifications(enabledOnly = false): NotificationConfig[] {
    let query = 'SELECT * FROM notifications';
    if (enabledOnly) {
      query += ' WHERE enabled = 1';
    }

    const stmt = this.db.prepare(query);
    const rows = stmt.all() as any[];
    return rows.map(row => ({
      id: row.id,
      name: row.name,
      type: row.type as any,
      config: row.config,
      events: JSON.parse(row.events),
      enabled: row.enabled === 1,
      createdAt: new Date(row.created_at)
    }));
  }

  /**
   * Delete notification
   */
  deleteNotification(id: string): boolean {
    const stmt = this.db.prepare('DELETE FROM notifications WHERE id = ?');
    const result = stmt.run(id);
    return result.changes > 0;
  }
}

/**
 * Global storage instance
 */
export const storage = new AgentRunStorage();
