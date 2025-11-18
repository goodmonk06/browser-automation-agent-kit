#!/usr/bin/env node
import { Command } from 'commander';
import dotenv from 'dotenv';
import { agentRegistry } from './core/agentRegistry';
import { browserManager } from './core/browserManager';
import { storage } from './core/storage';
import { AgentRunner } from './core/agentRunner';
import { logger } from './core/logger';
import { builtInAgents } from './agents';
import { AgentRunStatus } from './core/types';

// Load environment variables
dotenv.config();

// Register built-in agents
agentRegistry.registerMany(builtInAgents);

// Create program
const program = new Command();

program
  .name('agent-kit')
  .description('Browser automation agent kit powered by Playwright')
  .version('1.0.0');

/**
 * List all available agents
 */
program
  .command('list')
  .description('List all available agents')
  .action(() => {
    const agents = agentRegistry.list();

    if (agents.length === 0) {
      console.log('No agents registered.');
      return;
    }

    console.log('\nAvailable agents:\n');
    agents.forEach(agent => {
      console.log(`  ${agent.id}`);
      console.log(`    Name: ${agent.name}`);
      console.log(`    Description: ${agent.description}`);
      console.log('');
    });
  });

/**
 * Run an agent directly
 */
program
  .command('run <agentName>')
  .description('Run an agent immediately')
  .option('-a, --args <json>', 'JSON string of arguments', '{}')
  .action(async (agentName: string, options: any) => {
    try {
      // Parse arguments
      let args: Record<string, any> = {};
      try {
        args = JSON.parse(options.args);
      } catch (error) {
        console.error('Error: Invalid JSON in --args option');
        process.exit(1);
      }

      // Get agent
      const agent = agentRegistry.get(agentName);
      if (!agent) {
        console.error(`Error: Agent '${agentName}' not found`);
        console.log('\nRun "agent-kit list" to see available agents.');
        process.exit(1);
      }

      console.log(`\nRunning agent: ${agent.name}`);
      console.log(`Arguments: ${JSON.stringify(args, null, 2)}\n`);

      // Create runner and execute
      const runner = new AgentRunner(browserManager, storage);
      const result = await runner.runAgent(agent, args);

      // Display results
      console.log('\n' + '='.repeat(50));
      console.log('RESULT');
      console.log('='.repeat(50));
      console.log(`Success: ${result.success}`);

      if (result.data) {
        console.log('\nData:');
        console.log(JSON.stringify(result.data, null, 2));
      }

      if (result.error) {
        console.log(`\nError: ${result.error}`);
      }

      if (result.screenshots && result.screenshots.length > 0) {
        console.log('\nScreenshots:');
        result.screenshots.forEach(path => console.log(`  - ${path}`));
      }

      // Close browser
      await browserManager.close();

      process.exit(result.success ? 0 : 1);

    } catch (error: any) {
      console.error(`\nFatal error: ${error.message}`);
      await browserManager.close();
      process.exit(1);
    }
  });

/**
 * Enqueue an agent for background execution
 */
program
  .command('enqueue <agentName>')
  .description('Enqueue an agent for background execution')
  .option('-a, --args <json>', 'JSON string of arguments', '{}')
  .option('-p, --priority <number>', 'Job priority (higher = more important)', '0')
  .option('-d, --delay <ms>', 'Delay before execution in milliseconds', '0')
  .action(async (agentName: string, options: any) => {
    try {
      // Parse arguments
      let args: Record<string, any> = {};
      try {
        args = JSON.parse(options.args);
      } catch (error) {
        console.error('Error: Invalid JSON in --args option');
        process.exit(1);
      }

      // Verify agent exists
      const agent = agentRegistry.get(agentName);
      if (!agent) {
        console.error(`Error: Agent '${agentName}' not found`);
        console.log('\nRun "agent-kit list" to see available agents.');
        process.exit(1);
      }

      // Create run record
      const run = storage.createRun(agentName, args);

      // Lazy load queue (only when needed)
      const { agentQueue } = await import('./queue/queue');

      // Add to queue
      const job = await agentQueue.add(
        agentName,
        {
          agentName,
          args,
          runId: run.id
        },
        {
          priority: parseInt(options.priority),
          delay: parseInt(options.delay)
        }
      );

      console.log(`\nAgent enqueued successfully!`);
      console.log(`  Job ID: ${job.id}`);
      console.log(`  Run ID: ${run.id}`);
      console.log(`  Agent: ${agent.name}`);
      console.log(`\nStart a worker to process jobs:`);
      console.log(`  npm run worker`);

      process.exit(0);

    } catch (error: any) {
      console.error(`\nError: ${error.message}`);
      process.exit(1);
    }
  });

/**
 * View agent runs history
 */
program
  .command('history')
  .description('View agent run history')
  .option('-a, --agent <name>', 'Filter by agent name')
  .option('-l, --limit <number>', 'Number of runs to show', '20')
  .action((options: any) => {
    const runs = storage.getAllRuns(options.agent, parseInt(options.limit));

    if (runs.length === 0) {
      console.log('No runs found.');
      return;
    }

    console.log('\nAgent Run History:\n');
    runs.forEach(run => {
      const duration = run.finishedAt
        ? ((run.finishedAt.getTime() - run.startedAt.getTime()) / 1000).toFixed(2)
        : 'N/A';

      console.log(`  ${run.id}`);
      console.log(`    Agent: ${run.agentName}`);
      console.log(`    Status: ${run.status}`);
      console.log(`    Started: ${run.startedAt.toISOString()}`);
      console.log(`    Duration: ${duration}s`);

      if (run.error) {
        console.log(`    Error: ${run.error}`);
      }

      console.log('');
    });
  });

/**
 * View details of a specific run
 */
program
  .command('show <runId>')
  .description('Show details of a specific agent run')
  .action((runId: string) => {
    const run = storage.getRun(runId);

    if (!run) {
      console.error(`Run ${runId} not found.`);
      process.exit(1);
    }

    console.log('\n' + '='.repeat(50));
    console.log('AGENT RUN DETAILS');
    console.log('='.repeat(50));
    console.log(`ID: ${run.id}`);
    console.log(`Agent: ${run.agentName}`);
    console.log(`Status: ${run.status}`);
    console.log(`Started: ${run.startedAt.toISOString()}`);

    if (run.finishedAt) {
      const duration = ((run.finishedAt.getTime() - run.startedAt.getTime()) / 1000).toFixed(2);
      console.log(`Finished: ${run.finishedAt.toISOString()}`);
      console.log(`Duration: ${duration}s`);
    }

    console.log('\nArguments:');
    console.log(run.argsJson);

    if (run.result) {
      console.log('\nResult:');
      console.log(run.result);
    }

    if (run.error) {
      console.log('\nError:');
      console.log(run.error);
    }

    if (run.logs) {
      console.log('\nLogs:');
      console.log(run.logs);
    }
  });

/**
 * View statistics
 */
program
  .command('stats')
  .description('View agent execution statistics')
  .action(() => {
    const stats = storage.getStats();

    console.log('\n' + '='.repeat(50));
    console.log('STATISTICS');
    console.log('='.repeat(50));
    console.log(`Total runs: ${stats.total}`);

    console.log('\nBy Status:');
    Object.entries(stats.byStatus).forEach(([status, count]) => {
      console.log(`  ${status}: ${count}`);
    });

    console.log('\nBy Agent:');
    Object.entries(stats.byAgent).forEach(([agent, count]) => {
      console.log(`  ${agent}: ${count}`);
    });

    console.log('');
  });

/**
 * Schedule management commands
 */
const scheduleCmd = program
  .command('schedule')
  .description('Manage agent schedules');

scheduleCmd
  .command('list')
  .description('List all schedules')
  .action(async () => {
    try {
      const schedules = await storage.getAllSchedules();

      if (schedules.length === 0) {
        console.log('No schedules found.');
        return;
      }

      console.log('\nAgent Schedules:\n');
      schedules.forEach(schedule => {
        console.log(`  ${schedule.id}`);
        console.log(`    Name: ${schedule.name}`);
        console.log(`    Agent: ${schedule.agentName}`);
        console.log(`    Cron: ${schedule.cronExpression}`);
        console.log(`    Enabled: ${schedule.enabled ? 'Yes' : 'No'}`);
        console.log(`    Last Run: ${schedule.lastRunAt ? schedule.lastRunAt.toISOString() : 'Never'}`);
        console.log('');
      });
    } catch (error: any) {
      console.error(`Error: ${error.message}`);
      process.exit(1);
    }
  });

scheduleCmd
  .command('create')
  .description('Create a new schedule')
  .requiredOption('-n, --name <name>', 'Schedule name')
  .requiredOption('-a, --agent <agentName>', 'Agent to schedule')
  .requiredOption('-c, --cron <expression>', 'Cron expression')
  .option('-d, --description <text>', 'Schedule description')
  .option('--args <json>', 'JSON string of arguments', '{}')
  .option('--timezone <tz>', 'Timezone', 'UTC')
  .option('--disabled', 'Create as disabled', false)
  .action(async (options: any) => {
    try {
      // Verify agent exists
      const agent = agentRegistry.get(options.agent);
      if (!agent) {
        console.error(`Error: Agent '${options.agent}' not found`);
        process.exit(1);
      }

      // Parse arguments
      let args: Record<string, any> = {};
      try {
        args = JSON.parse(options.args);
      } catch (error) {
        console.error('Error: Invalid JSON in --args option');
        process.exit(1);
      }

      // Create schedule
      const schedule = await storage.createSchedule({
        agentName: options.agent,
        name: options.name,
        description: options.description,
        cronExpression: options.cron,
        timezone: options.timezone,
        argsJson: JSON.stringify(args),
        enabled: !options.disabled
      });

      console.log('\nSchedule created successfully!');
      console.log(`  ID: ${schedule.id}`);
      console.log(`  Name: ${schedule.name}`);
      console.log(`  Cron: ${schedule.cronExpression}`);
      console.log(`  Enabled: ${schedule.enabled ? 'Yes' : 'No'}`);
    } catch (error: any) {
      console.error(`Error: ${error.message}`);
      process.exit(1);
    }
  });

scheduleCmd
  .command('delete <scheduleId>')
  .description('Delete a schedule')
  .action(async (scheduleId: string) => {
    try {
      await storage.deleteSchedule(scheduleId);
      console.log(`Schedule ${scheduleId} deleted successfully.`);
    } catch (error: any) {
      console.error(`Error: ${error.message}`);
      process.exit(1);
    }
  });

scheduleCmd
  .command('enable <scheduleId>')
  .description('Enable a schedule')
  .action(async (scheduleId: string) => {
    try {
      await storage.updateSchedule(scheduleId, { enabled: true });
      console.log(`Schedule ${scheduleId} enabled.`);
    } catch (error: any) {
      console.error(`Error: ${error.message}`);
      process.exit(1);
    }
  });

scheduleCmd
  .command('disable <scheduleId>')
  .description('Disable a schedule')
  .action(async (scheduleId: string) => {
    try {
      await storage.updateSchedule(scheduleId, { enabled: false });
      console.log(`Schedule ${scheduleId} disabled.`);
    } catch (error: any) {
      console.error(`Error: ${error.message}`);
      process.exit(1);
    }
  });

/**
 * Template management commands
 */
const templateCmd = program
  .command('template')
  .description('Manage agent templates');

templateCmd
  .command('list')
  .description('List all templates')
  .action(async () => {
    try {
      const templates = await storage.getAllTemplates();

      if (templates.length === 0) {
        console.log('No templates found.');
        return;
      }

      console.log('\nAgent Templates:\n');
      templates.forEach(template => {
        console.log(`  ${template.id}`);
        console.log(`    Name: ${template.name}`);
        console.log(`    Agent: ${template.agentName}`);
        console.log(`    Description: ${template.description}`);
        console.log(`    Tags: ${template.tags.join(', ') || 'None'}`);
        console.log('');
      });
    } catch (error: any) {
      console.error(`Error: ${error.message}`);
      process.exit(1);
    }
  });

templateCmd
  .command('create')
  .description('Create a new template')
  .requiredOption('-n, --name <name>', 'Template name')
  .requiredOption('-a, --agent <agentName>', 'Agent name')
  .requiredOption('-d, --description <text>', 'Template description')
  .option('--args <json>', 'JSON string of arguments', '{}')
  .option('--tags <tags>', 'Comma-separated tags', '')
  .action(async (options: any) => {
    try {
      // Verify agent exists
      const agent = agentRegistry.get(options.agent);
      if (!agent) {
        console.error(`Error: Agent '${options.agent}' not found`);
        process.exit(1);
      }

      // Parse arguments
      let args: Record<string, any> = {};
      try {
        args = JSON.parse(options.args);
      } catch (error) {
        console.error('Error: Invalid JSON in --args option');
        process.exit(1);
      }

      // Parse tags
      const tags = options.tags
        ? options.tags.split(',').map((t: string) => t.trim())
        : [];

      // Create template
      const template = await storage.createTemplate({
        agentName: options.agent,
        name: options.name,
        description: options.description,
        argsJson: JSON.stringify(args),
        tags
      });

      console.log('\nTemplate created successfully!');
      console.log(`  ID: ${template.id}`);
      console.log(`  Name: ${template.name}`);
      console.log(`  Agent: ${template.agentName}`);
    } catch (error: any) {
      console.error(`Error: ${error.message}`);
      process.exit(1);
    }
  });

templateCmd
  .command('delete <templateId>')
  .description('Delete a template')
  .action(async (templateId: string) => {
    try {
      await storage.deleteTemplate(templateId);
      console.log(`Template ${templateId} deleted successfully.`);
    } catch (error: any) {
      console.error(`Error: ${error.message}`);
      process.exit(1);
    }
  });

templateCmd
  .command('use <templateId>')
  .description('Run an agent using a template')
  .action(async (templateId: string) => {
    try {
      const template = await storage.getTemplate(templateId);
      if (!template) {
        console.error(`Template ${templateId} not found.`);
        process.exit(1);
      }

      // Get agent
      const agent = agentRegistry.get(template.agentName);
      if (!agent) {
        console.error(`Agent '${template.agentName}' not found`);
        process.exit(1);
      }

      // Parse args
      const args = JSON.parse(template.argsJson);

      console.log(`\nRunning agent from template: ${template.name}`);
      console.log(`Agent: ${agent.name}`);
      console.log(`Arguments: ${JSON.stringify(args, null, 2)}\n`);

      // Create runner and execute
      const runner = new AgentRunner(browserManager, storage);
      const result = await runner.runAgent(agent, args);

      // Display results
      console.log('\n' + '='.repeat(50));
      console.log('RESULT');
      console.log('='.repeat(50));
      console.log(`Success: ${result.success}`);

      if (result.data) {
        console.log('\nData:');
        console.log(JSON.stringify(result.data, null, 2));
      }

      if (result.error) {
        console.log(`\nError: ${result.error}`);
      }

      // Close browser
      await browserManager.close();

      process.exit(result.success ? 0 : 1);

    } catch (error: any) {
      console.error(`\nError: ${error.message}`);
      await browserManager.close();
      process.exit(1);
    }
  });

// Parse arguments
program.parse();
