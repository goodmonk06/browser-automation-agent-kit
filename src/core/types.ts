import { Browser, Page } from 'playwright';
import { z } from 'zod';

/**
 * Status of an agent run
 */
export enum AgentRunStatus {
  PENDING = 'pending',
  RUNNING = 'running',
  SUCCESS = 'success',
  FAILED = 'failed',
  CANCELLED = 'cancelled'
}

/**
 * Result returned by an agent's run function
 */
export interface AgentResult {
  success: boolean;
  data?: any;
  error?: string;
  screenshots?: string[];
  metadata?: Record<string, any>;
}

/**
 * Context provided to agents during execution
 */
export interface AgentContext {
  browser: Browser;
  page: Page;
  log: (message: string, level?: 'info' | 'warn' | 'error') => void;
  args: Record<string, any>;
}

/**
 * Definition of an automation agent
 */
export interface AgentDefinition {
  id: string;
  name: string;
  description: string;
  /**
   * Execute the agent with the given arguments
   */
  run: (context: AgentContext) => Promise<AgentResult>;
  /**
   * Optional Zod schema for validating arguments
   */
  argsSchema?: z.ZodSchema<any>;
}

/**
 * Persisted record of an agent run
 */
export interface AgentRun {
  id: string;
  agentName: string;
  argsJson: string;
  status: AgentRunStatus;
  logs: string;
  result?: string;
  startedAt: Date;
  finishedAt?: Date;
  error?: string;
}

/**
 * Configuration for the browser
 */
export interface BrowserConfig {
  headless?: boolean;
  userAgent?: string;
  viewport?: {
    width: number;
    height: number;
  };
}

/**
 * Job data for queue
 */
export interface AgentJobData {
  agentName: string;
  args: Record<string, any>;
  runId?: string;
  scheduleId?: string;
}

/**
 * Schedule for recurring agent execution
 */
export interface AgentSchedule {
  id: string;
  agentName: string;
  name: string;
  description?: string;
  cronExpression: string;
  timezone: string;
  argsJson: string;
  enabled: boolean;
  lastRunAt?: Date;
  nextRunAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Tag for categorizing agents and runs
 */
export interface Tag {
  id: string;
  name: string;
  color?: string;
  createdAt: Date;
}

/**
 * Agent template for pre-configured setups
 */
export interface AgentTemplate {
  id: string;
  agentName: string;
  name: string;
  description: string;
  argsJson: string;
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Notification configuration
 */
export interface NotificationConfig {
  id: string;
  name: string;
  type: 'webhook' | 'email' | 'slack' | 'console';
  config: string; // JSON
  events: string[]; // run.success, run.failed, etc.
  enabled: boolean;
  createdAt: Date;
}

/**
 * Domain event for extensibility
 */
export interface DomainEvent {
  id: string;
  type: string;
  payload: any;
  timestamp: Date;
  metadata?: Record<string, any>;
}
