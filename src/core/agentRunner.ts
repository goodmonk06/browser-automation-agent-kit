import { Page } from 'playwright';
import { AgentDefinition, AgentContext, AgentResult, AgentRunStatus } from './types';
import { BrowserManager } from './browserManager';
import { AgentRunStorage } from './storage';
import { MemoryLogger, logger } from './logger';
import path from 'path';
import fs from 'fs';

/**
 * Orchestrates the execution of agents
 */
export class AgentRunner {
  constructor(
    private browserManager: BrowserManager,
    private storage: AgentRunStorage
  ) {}

  /**
   * Execute an agent with the given arguments
   */
  async runAgent(
    agent: AgentDefinition,
    args: Record<string, any> = {},
    runId?: string
  ): Promise<AgentResult> {
    // Validate arguments if schema is provided
    let validatedArgs = args;
    if (agent.argsSchema) {
      try {
        validatedArgs = agent.argsSchema.parse(args);
      } catch (error: any) {
        const errorMessage = `Validation error: ${error.message}`;
        logger.error(errorMessage, error);
        return {
          success: false,
          error: errorMessage
        };
      }
    }

    // Create or get run record
    const agentRun = runId
      ? this.storage.getRun(runId)
      : this.storage.createRun(agent.id, validatedArgs);

    if (!agentRun) {
      throw new Error(`Agent run ${runId} not found`);
    }

    // Create memory logger for this run
    const memoryLogger = new MemoryLogger();

    let browser;
    let page: Page | undefined;
    let result: AgentResult;

    try {
      // Update status to running
      this.storage.updateRun(agentRun.id, {
        status: AgentRunStatus.RUNNING
      });

      memoryLogger.log(`Starting agent: ${agent.name}`);
      memoryLogger.log(`Arguments: ${JSON.stringify(validatedArgs, null, 2)}`);

      // Launch browser and create page
      browser = await this.browserManager.launch();
      page = await this.browserManager.createPage();

      memoryLogger.log('Browser launched successfully');

      // Create agent context
      const context: AgentContext = {
        browser,
        page,
        log: (message: string, level?: 'info' | 'warn' | 'error') => {
          memoryLogger.log(message, level);
        },
        args: validatedArgs
      };

      // Execute agent
      memoryLogger.log('Executing agent...');
      result = await agent.run(context);

      memoryLogger.log(`Agent completed with status: ${result.success ? 'SUCCESS' : 'FAILED'}`);

      if (result.error) {
        memoryLogger.log(`Error: ${result.error}`, 'error');
      }

      // Save screenshots if any
      if (result.screenshots && result.screenshots.length > 0) {
        memoryLogger.log(`Saved ${result.screenshots.length} screenshot(s)`);
      }

      // Update run record
      this.storage.updateRun(agentRun.id, {
        status: result.success ? AgentRunStatus.SUCCESS : AgentRunStatus.FAILED,
        logs: memoryLogger.getLogsAsString(),
        result: JSON.stringify(result.data || {}),
        error: result.error,
        finishedAt: new Date()
      });

    } catch (error: any) {
      const errorMessage = error.message || String(error);
      memoryLogger.log(`Fatal error: ${errorMessage}`, 'error');
      memoryLogger.log(`Stack trace: ${error.stack}`, 'error');

      logger.error(`Agent ${agent.id} failed:`, error);

      // Update run record with error
      this.storage.updateRun(agentRun.id, {
        status: AgentRunStatus.FAILED,
        logs: memoryLogger.getLogsAsString(),
        error: errorMessage,
        finishedAt: new Date()
      });

      result = {
        success: false,
        error: errorMessage
      };
    } finally {
      // Clean up page
      if (page) {
        try {
          await page.close();
        } catch (e) {
          logger.warn('Error closing page:', e);
        }
      }
    }

    return result;
  }

  /**
   * Take a screenshot and save it
   */
  async takeScreenshot(page: Page, name: string): Promise<string> {
    const screenshotDir = path.join(process.cwd(), 'screenshots');

    // Ensure directory exists
    if (!fs.existsSync(screenshotDir)) {
      fs.mkdirSync(screenshotDir, { recursive: true });
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `${name}-${timestamp}.png`;
    const filepath = path.join(screenshotDir, filename);

    await page.screenshot({ path: filepath, fullPage: true });

    return filepath;
  }
}
