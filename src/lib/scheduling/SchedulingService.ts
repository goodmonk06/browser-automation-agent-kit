import * as cron from 'node-cron';
import { AgentRunStorage } from '../../core/storage';
import { AgentSchedule } from '../../core/types';
import { v4 as uuidv4 } from 'uuid';
import { globalEvents } from '../events';
import { SystemEvents } from '../events/events';
import { AgentRunner } from '../../core/agentRunner';
import { AgentRegistry } from '../../core/agentRegistry';
import { chromium } from 'playwright';

/**
 * Scheduled task wrapper
 */
interface ScheduledTask {
  schedule: AgentSchedule;
  cronTask: cron.ScheduledTask;
}

/**
 * Scheduling service configuration
 */
export interface SchedulingConfig {
  storage: AgentRunStorage;
  registry: AgentRegistry;
  timezone?: string;
  enableLogging?: boolean;
}

/**
 * Scheduling service - manages cron-based agent execution
 */
export class SchedulingService {
  private storage: AgentRunStorage;
  private registry: AgentRegistry;
  private tasks: Map<string, ScheduledTask> = new Map();
  private timezone: string;
  private enableLogging: boolean;
  private isRunning = false;

  constructor(config: SchedulingConfig) {
    this.storage = config.storage;
    this.registry = config.registry;
    this.timezone = config.timezone || 'UTC';
    this.enableLogging = config.enableLogging !== false;
  }

  /**
   * Start the scheduling service
   * Loads all enabled schedules and starts their cron tasks
   */
  async start(): Promise<void> {
    if (this.isRunning) {
      throw new Error('Scheduling service is already running');
    }

    this.log('Starting scheduling service...');

    // Load all enabled schedules
    const schedules = await this.storage.getAllSchedules();
    const enabledSchedules = schedules.filter((s: AgentSchedule) => s.enabled);

    this.log(`Found ${enabledSchedules.length} enabled schedules`);

    // Start each schedule
    for (const schedule of enabledSchedules) {
      try {
        await this.addSchedule(schedule);
        this.log(`  ✓ Scheduled: ${schedule.name} (${schedule.cronExpression})`);
      } catch (error: any) {
        console.error(`Failed to schedule ${schedule.name}:`, error.message);
      }
    }

    this.isRunning = true;
    this.log('Scheduling service started');

    await globalEvents.emit(SystemEvents.SYSTEM_STARTED, {
      component: 'scheduling',
      scheduleCount: this.tasks.size
    });
  }

  /**
   * Stop the scheduling service
   * Stops all running cron tasks
   */
  async stop(): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    this.log('Stopping scheduling service...');

    // Stop all tasks
    for (const [id, task] of this.tasks.entries()) {
      task.cronTask.stop();
      this.log(`  ✓ Stopped: ${task.schedule.name}`);
    }

    this.tasks.clear();
    this.isRunning = false;
    this.log('Scheduling service stopped');

    await globalEvents.emit(SystemEvents.SYSTEM_STOPPED, {
      component: 'scheduling'
    });
  }

  /**
   * Add or update a schedule
   * @param schedule Schedule to add
   */
  async addSchedule(schedule: AgentSchedule): Promise<void> {
    // Remove existing task if present
    if (this.tasks.has(schedule.id)) {
      this.tasks.get(schedule.id)!.cronTask.stop();
      this.tasks.delete(schedule.id);
    }

    // Only schedule if enabled
    if (!schedule.enabled) {
      return;
    }

    // Validate cron expression
    if (!cron.validate(schedule.cronExpression)) {
      throw new Error(`Invalid cron expression: ${schedule.cronExpression}`);
    }

    // Verify agent exists
    if (!this.registry.get(schedule.agentName)) {
      throw new Error(`Agent not found: ${schedule.agentName}`);
    }

    // Create cron task
    const cronTask = cron.schedule(
      schedule.cronExpression,
      async () => {
        await this.executeScheduledAgent(schedule);
      },
      {
        timezone: schedule.timezone || this.timezone
      }
    );

    this.tasks.set(schedule.id, {
      schedule,
      cronTask
    });

    // Calculate next run time (approximate)
    const nextRun = this.calculateNextRun(schedule.cronExpression);
    if (nextRun) {
      await this.storage.updateSchedule(schedule.id, {
        nextRunAt: nextRun || undefined
      });
    }
  }

  /**
   * Remove a schedule
   * @param scheduleId Schedule ID
   */
  async removeSchedule(scheduleId: string): Promise<void> {
    const task = this.tasks.get(scheduleId);
    if (task) {
      task.cronTask.stop();
      this.tasks.delete(scheduleId);
      this.log(`Removed schedule: ${task.schedule.name}`);
    }
  }

  /**
   * Enable a schedule
   * @param scheduleId Schedule ID
   */
  async enableSchedule(scheduleId: string): Promise<void> {
    const schedule = await this.storage.getSchedule(scheduleId);
    if (!schedule) {
      throw new Error(`Schedule not found: ${scheduleId}`);
    }

    await this.storage.updateSchedule(scheduleId, { enabled: true });
    schedule.enabled = true;
    await this.addSchedule(schedule);

    await globalEvents.emit(SystemEvents.SCHEDULE_ENABLED, {
      scheduleId,
      scheduleName: schedule.name
    });
  }

  /**
   * Disable a schedule
   * @param scheduleId Schedule ID
   */
  async disableSchedule(scheduleId: string): Promise<void> {
    const schedule = await this.storage.getSchedule(scheduleId);
    if (!schedule) {
      throw new Error(`Schedule not found: ${scheduleId}`);
    }

    await this.storage.updateSchedule(scheduleId, { enabled: false });
    await this.removeSchedule(scheduleId);

    await globalEvents.emit(SystemEvents.SCHEDULE_DISABLED, {
      scheduleId,
      scheduleName: schedule.name
    });
  }

  /**
   * Get all active schedules
   */
  getActiveSchedules(): AgentSchedule[] {
    return Array.from(this.tasks.values()).map(t => t.schedule);
  }

  /**
   * Get service status
   */
  getStatus() {
    return {
      running: this.isRunning,
      activeSchedules: this.tasks.size,
      schedules: Array.from(this.tasks.values()).map(t => ({
        id: t.schedule.id,
        name: t.schedule.name,
        agentName: t.schedule.agentName,
        cronExpression: t.schedule.cronExpression,
        lastRunAt: t.schedule.lastRunAt,
        nextRunAt: t.schedule.nextRunAt
      }))
    };
  }

  /**
   * Execute a scheduled agent
   */
  private async executeScheduledAgent(schedule: AgentSchedule): Promise<void> {
    const runId = uuidv4();

    this.log(`Executing scheduled agent: ${schedule.name} (${schedule.agentName})`);

    await globalEvents.emit(SystemEvents.SCHEDULE_TRIGGERED, {
      scheduleId: schedule.id,
      scheduleName: schedule.name,
      agentName: schedule.agentName,
      runId
    });

    try {
      // Parse args
      const args = JSON.parse(schedule.argsJson);

      // Get agent definition
      const agent = this.registry.get(schedule.agentName);
      if (!agent) {
        throw new Error(`Agent not found: ${schedule.agentName}`);
      }

      // Create browser manager stub for scheduling
      const browserManager = {
        async getBrowser() {
          return chromium.launch({ headless: true });
        },
        async close() {
          // Browser is closed after each run
        }
      };

      // Run agent using AgentRunner
      const runner = new AgentRunner(browserManager as any, this.storage);
      const result = await runner.runAgent(agent, args);

      this.log(`  ✓ Completed: ${schedule.name} (success: ${result.success})`);

      // Update last run time
      const nextRun = this.calculateNextRun(schedule.cronExpression);
      await this.storage.updateSchedule(schedule.id, {
        lastRunAt: new Date(),
        nextRunAt: nextRun || undefined
      });
    } catch (error: any) {
      console.error(`Error executing scheduled agent ${schedule.name}:`, error);

      await globalEvents.emit(SystemEvents.SYSTEM_ERROR, {
        component: 'scheduling',
        error: error.message,
        details: {
          scheduleId: schedule.id,
          scheduleName: schedule.name,
          agentName: schedule.agentName
        }
      });
    }
  }

  /**
   * Calculate next run time (approximate)
   */
  private calculateNextRun(cronExpression: string): Date | null {
    try {
      // This is a simple approximation
      // In a production system, you'd use a proper cron parser
      const now = new Date();
      const nextRun = new Date(now.getTime() + 60 * 1000); // Add 1 minute as placeholder
      return nextRun;
    } catch {
      return null;
    }
  }

  private log(message: string): void {
    if (this.enableLogging) {
      console.log(`[Scheduler] ${message}`);
    }
  }
}
