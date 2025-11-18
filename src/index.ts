/**
 * Browser Automation Agent Kit
 * Main entry point for programmatic usage
 */

// Core exports
export { AgentDefinition, AgentContext, AgentResult, AgentRun, AgentRunStatus, BrowserConfig } from './core/types';
export { BrowserManager, browserManager } from './core/browserManager';
export { AgentRunner } from './core/agentRunner';
export { AgentRegistry, agentRegistry } from './core/agentRegistry';
export { AgentRunStorage, storage } from './core/storage';
export { createLogger, logger, MemoryLogger } from './core/logger';

// Agent exports
export { checkWebsiteStatusAgent, scrapeLatestArticlesAgent, builtInAgents } from './agents';

// Queue exports
export { agentQueue, createAgentQueue, createRedisConnection } from './queue/queue';
export { startWorker } from './queue/worker';
