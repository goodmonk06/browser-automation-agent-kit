#!/usr/bin/env node
import { Worker, Job } from 'bullmq';
import { AgentJobData } from '../core/types';
import { createRedisConnection } from './queue';
import { agentRegistry } from '../core/agentRegistry';
import { browserManager } from '../core/browserManager';
import { storage } from '../core/storage';
import { AgentRunner } from '../core/agentRunner';
import { logger } from '../core/logger';
import { builtInAgents } from '../agents';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

// Register built-in agents
agentRegistry.registerMany(builtInAgents);

// Create agent runner
const agentRunner = new AgentRunner(browserManager, storage);

/**
 * Process a job from the queue
 */
async function processJob(job: Job<AgentJobData>): Promise<any> {
  const { agentName, args, runId } = job.data;

  logger.info(`Processing job ${job.id}: ${agentName}`, { args });

  // Get agent from registry
  const agent = agentRegistry.get(agentName);

  if (!agent) {
    throw new Error(`Agent ${agentName} not found in registry`);
  }

  // Run the agent
  const result = await agentRunner.runAgent(agent, args, runId);

  logger.info(`Job ${job.id} completed`, {
    success: result.success,
    agentName
  });

  return result;
}

/**
 * Create and start the worker
 */
function startWorker() {
  const connection = createRedisConnection();

  const worker = new Worker<AgentJobData>('agent-tasks', processJob, {
    connection,
    concurrency: 3,
    limiter: {
      max: 10,
      duration: 1000
    }
  });

  worker.on('completed', (job) => {
    logger.info(`Job ${job.id} completed successfully`);
  });

  worker.on('failed', (job, err) => {
    logger.error(`Job ${job?.id} failed:`, err);
  });

  worker.on('error', (err) => {
    logger.error('Worker error:', err);
  });

  logger.info('Worker started, waiting for jobs...');

  // Graceful shutdown
  process.on('SIGTERM', async () => {
    logger.info('SIGTERM received, shutting down...');
    await worker.close();
    await browserManager.close();
    storage.close();
    process.exit(0);
  });

  process.on('SIGINT', async () => {
    logger.info('SIGINT received, shutting down...');
    await worker.close();
    await browserManager.close();
    storage.close();
    process.exit(0);
  });

  return worker;
}

// Start the worker if this file is run directly
if (require.main === module) {
  startWorker();
}

export { startWorker };
