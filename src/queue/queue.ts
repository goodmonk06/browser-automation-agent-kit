import { Queue, QueueOptions } from 'bullmq';
import { Redis } from 'ioredis';
import { AgentJobData } from '../core/types';
import { logger } from '../core/logger';

/**
 * Create Redis connection
 */
export function createRedisConnection(): Redis {
  const redis = new Redis({
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
    password: process.env.REDIS_PASSWORD || undefined,
    maxRetriesPerRequest: null
  });

  redis.on('error', (error) => {
    logger.error('Redis connection error:', error);
  });

  redis.on('connect', () => {
    logger.info('Connected to Redis');
  });

  return redis;
}

/**
 * Create the agent queue
 */
export function createAgentQueue(): Queue<AgentJobData> {
  const connection = createRedisConnection();

  const queueOptions: QueueOptions = {
    connection,
    defaultJobOptions: {
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 2000
      },
      removeOnComplete: {
        count: 100,
        age: 24 * 3600 // 24 hours
      },
      removeOnFail: {
        count: 200,
        age: 7 * 24 * 3600 // 7 days
      }
    }
  };

  const queue = new Queue<AgentJobData>('agent-tasks', queueOptions);

  logger.info('Agent queue created');

  return queue;
}

/**
 * Global queue instance
 */
export const agentQueue = createAgentQueue();
