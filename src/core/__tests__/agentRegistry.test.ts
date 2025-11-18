import { describe, it, expect, beforeEach } from 'vitest';
import { AgentRegistry } from '../agentRegistry';
import { AgentDefinition } from '../types';
import { z } from 'zod';

describe('AgentRegistry', () => {
  let registry: AgentRegistry;

  const testAgent: AgentDefinition = {
    id: 'test-agent',
    name: 'Test Agent',
    description: 'A test agent',
    argsSchema: z.object({
      input: z.string()
    }),
    run: async () => ({ success: true })
  };

  beforeEach(() => {
    registry = new AgentRegistry();
  });

  it('should register an agent', () => {
    registry.register(testAgent);
    expect(registry.has('test-agent')).toBe(true);
    expect(registry.count()).toBe(1);
  });

  it('should retrieve a registered agent', () => {
    registry.register(testAgent);
    const retrieved = registry.get('test-agent');
    expect(retrieved).toBeDefined();
    expect(retrieved?.id).toBe('test-agent');
    expect(retrieved?.name).toBe('Test Agent');
  });

  it('should return undefined for non-existent agent', () => {
    const retrieved = registry.get('non-existent');
    expect(retrieved).toBeUndefined();
  });

  it('should register multiple agents', () => {
    const agent2: AgentDefinition = {
      id: 'test-agent-2',
      name: 'Test Agent 2',
      description: 'Another test agent',
      run: async () => ({ success: true })
    };

    registry.registerMany([testAgent, agent2]);
    expect(registry.count()).toBe(2);
    expect(registry.has('test-agent')).toBe(true);
    expect(registry.has('test-agent-2')).toBe(true);
  });

  it('should list all agents', () => {
    registry.register(testAgent);
    const list = registry.list();
    expect(list).toHaveLength(1);
    expect(list[0]).toEqual({
      id: 'test-agent',
      name: 'Test Agent',
      description: 'A test agent'
    });
  });

  it('should unregister an agent', () => {
    registry.register(testAgent);
    expect(registry.has('test-agent')).toBe(true);

    const removed = registry.unregister('test-agent');
    expect(removed).toBe(true);
    expect(registry.has('test-agent')).toBe(false);
  });

  it('should return false when unregistering non-existent agent', () => {
    const removed = registry.unregister('non-existent');
    expect(removed).toBe(false);
  });

  it('should get all registered agents', () => {
    const agent2: AgentDefinition = {
      id: 'test-agent-2',
      name: 'Test Agent 2',
      description: 'Another test agent',
      run: async () => ({ success: true })
    };

    registry.registerMany([testAgent, agent2]);
    const all = registry.getAll();
    expect(all).toHaveLength(2);
    expect(all.map(a => a.id)).toContain('test-agent');
    expect(all.map(a => a.id)).toContain('test-agent-2');
  });
});
