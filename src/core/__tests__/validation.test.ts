import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { AgentRunner } from '../agentRunner';
import { BrowserManager } from '../browserManager';
import { AgentRunStorage } from '../storage';
import { AgentDefinition } from '../types';
import { z } from 'zod';
import fs from 'fs';
import path from 'path';

describe('Agent Validation', () => {
  let runner: AgentRunner;
  let storage: AgentRunStorage;
  let browserManager: BrowserManager;
  const testDbPath = path.join(process.cwd(), 'test-validation.sqlite');

  beforeEach(() => {
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
    storage = new AgentRunStorage(testDbPath);
    browserManager = new BrowserManager({ headless: true });
    runner = new AgentRunner(browserManager, storage);
  });

  afterEach(async () => {
    await browserManager.close();
    storage.close();
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
  });

  it('should validate arguments with Zod schema', async () => {
    const testAgent: AgentDefinition = {
      id: 'test-validation',
      name: 'Test Validation',
      description: 'Tests validation',
      argsSchema: z.object({
        url: z.string().url(),
        count: z.number().positive()
      }),
      run: async (context) => {
        return { success: true, data: context.args };
      }
    };

    const validArgs = { url: 'https://example.com', count: 5 };
    const result = await runner.runAgent(testAgent, validArgs);

    expect(result.success).toBe(true);
  });

  it('should reject invalid URL', async () => {
    const testAgent: AgentDefinition = {
      id: 'test-url-validation',
      name: 'Test URL Validation',
      description: 'Tests URL validation',
      argsSchema: z.object({
        url: z.string().url('Must be a valid URL')
      }),
      run: async () => ({ success: true })
    };

    const invalidArgs = { url: 'not-a-url' };
    const result = await runner.runAgent(testAgent, invalidArgs);

    expect(result.success).toBe(false);
    expect(result.error).toContain('Validation error');
  });

  it('should reject negative numbers', async () => {
    const testAgent: AgentDefinition = {
      id: 'test-number-validation',
      name: 'Test Number Validation',
      description: 'Tests number validation',
      argsSchema: z.object({
        count: z.number().positive()
      }),
      run: async () => ({ success: true })
    };

    const invalidArgs = { count: -5 };
    const result = await runner.runAgent(testAgent, invalidArgs);

    expect(result.success).toBe(false);
    expect(result.error).toContain('Validation error');
  });

  it('should apply default values from schema', async () => {
    const testAgent: AgentDefinition = {
      id: 'test-defaults',
      name: 'Test Defaults',
      description: 'Tests default values',
      argsSchema: z.object({
        url: z.string().url(),
        timeout: z.number().default(30000)
      }),
      run: async (context) => {
        return { success: true, data: context.args };
      }
    };

    const argsWithoutTimeout = { url: 'https://example.com' };
    const result = await runner.runAgent(testAgent, argsWithoutTimeout);

    expect(result.success).toBe(true);
    expect(result.data?.timeout).toBe(30000);
  });

  it('should work without validation schema', async () => {
    const testAgent: AgentDefinition = {
      id: 'test-no-validation',
      name: 'Test No Validation',
      description: 'Tests without validation',
      run: async (context) => {
        return { success: true, data: context.args };
      }
    };

    const anyArgs = { foo: 'bar', baz: 123 };
    const result = await runner.runAgent(testAgent, anyArgs);

    expect(result.success).toBe(true);
    expect(result.data).toEqual(anyArgs);
  });
});
