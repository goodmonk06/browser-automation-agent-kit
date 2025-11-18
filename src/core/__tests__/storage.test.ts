import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { AgentRunStorage } from '../storage';
import { AgentRunStatus } from '../types';
import fs from 'fs';
import path from 'path';

describe('AgentRunStorage', () => {
  let storage: AgentRunStorage;
  const testDbPath = path.join(process.cwd(), 'test-agent-runs.sqlite');

  beforeEach(() => {
    // Clean up test database if it exists
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
    storage = new AgentRunStorage(testDbPath);
  });

  afterEach(() => {
    storage.close();
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
  });

  it('should create a new agent run', () => {
    const run = storage.createRun('test-agent', { input: 'test' });

    expect(run.id).toBeDefined();
    expect(run.agentName).toBe('test-agent');
    expect(run.status).toBe(AgentRunStatus.PENDING);
    expect(run.argsJson).toBe('{"input":"test"}');
  });

  it('should retrieve an agent run by ID', () => {
    const created = storage.createRun('test-agent', { input: 'test' });
    const retrieved = storage.getRun(created.id);

    expect(retrieved).toBeDefined();
    expect(retrieved?.id).toBe(created.id);
    expect(retrieved?.agentName).toBe('test-agent');
  });

  it('should return null for non-existent run', () => {
    const retrieved = storage.getRun('non-existent-id');
    expect(retrieved).toBeNull();
  });

  it('should update an agent run', () => {
    const run = storage.createRun('test-agent', { input: 'test' });

    storage.updateRun(run.id, {
      status: AgentRunStatus.RUNNING,
      logs: 'Test log'
    });

    const updated = storage.getRun(run.id);
    expect(updated?.status).toBe(AgentRunStatus.RUNNING);
    expect(updated?.logs).toBe('Test log');
  });

  it('should get all runs', () => {
    storage.createRun('agent-1', { input: 'test1' });
    storage.createRun('agent-2', { input: 'test2' });
    storage.createRun('agent-1', { input: 'test3' });

    const allRuns = storage.getAllRuns();
    expect(allRuns).toHaveLength(3);
  });

  it('should filter runs by agent name', () => {
    storage.createRun('agent-1', { input: 'test1' });
    storage.createRun('agent-2', { input: 'test2' });
    storage.createRun('agent-1', { input: 'test3' });

    const agent1Runs = storage.getAllRuns('agent-1');
    expect(agent1Runs).toHaveLength(2);
    expect(agent1Runs.every(r => r.agentName === 'agent-1')).toBe(true);
  });

  it('should get runs by status', () => {
    const run1 = storage.createRun('agent-1', { input: 'test1' });
    const run2 = storage.createRun('agent-2', { input: 'test2' });

    storage.updateRun(run1.id, { status: AgentRunStatus.SUCCESS });
    storage.updateRun(run2.id, { status: AgentRunStatus.FAILED });

    const successRuns = storage.getRunsByStatus(AgentRunStatus.SUCCESS);
    expect(successRuns).toHaveLength(1);
    expect(successRuns[0].status).toBe(AgentRunStatus.SUCCESS);
  });

  it('should get statistics', () => {
    storage.createRun('agent-1', { input: 'test1' });
    const run2 = storage.createRun('agent-2', { input: 'test2' });
    const run3 = storage.createRun('agent-1', { input: 'test3' });

    storage.updateRun(run2.id, { status: AgentRunStatus.SUCCESS });
    storage.updateRun(run3.id, { status: AgentRunStatus.FAILED });

    const stats = storage.getStats();

    expect(stats.total).toBe(3);
    expect(stats.byStatus[AgentRunStatus.PENDING]).toBe(1);
    expect(stats.byStatus[AgentRunStatus.SUCCESS]).toBe(1);
    expect(stats.byStatus[AgentRunStatus.FAILED]).toBe(1);
    expect(stats.byAgent['agent-1']).toBe(2);
    expect(stats.byAgent['agent-2']).toBe(1);
  });

  it('should limit returned runs', () => {
    for (let i = 0; i < 10; i++) {
      storage.createRun('test-agent', { input: `test${i}` });
    }

    const limited = storage.getAllRuns(undefined, 5);
    expect(limited).toHaveLength(5);
  });
});
