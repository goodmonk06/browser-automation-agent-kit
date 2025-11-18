# Browser Automation Agent Kit

A powerful framework for defining and running browser automation tasks ("agents") with Playwright, featuring comprehensive logging, simple scheduling, and queue-based execution.

## Features

- **Agent-Based Architecture**: Define reusable browser automation tasks as agents
- **CLI Interface**: Easy-to-use command-line interface for running and managing agents
- **Queue System**: Background job processing with BullMQ and Redis
- **Persistent Storage**: SQLite-based storage for tracking agent runs and logs
- **Built-in Agents**: Ready-to-use agents for common tasks
- **Extensible**: Easy to add custom agents for your specific needs

## Tech Stack

- **Node.js + TypeScript**: Type-safe development
- **Playwright**: Reliable browser automation
- **BullMQ + Redis**: Robust job queue system
- **Commander.js**: Full-featured CLI
- **SQLite**: Lightweight, persistent storage
- **Winston**: Comprehensive logging

## Installation

```bash
npm install
```

### Prerequisites

- Node.js 18+
- Redis server (for queue functionality)

### Setup

1. Copy the example environment file:
```bash
cp .env.example .env
```

2. Configure your environment variables in `.env`:
```env
REDIS_HOST=localhost
REDIS_PORT=6379
DATABASE_PATH=./agent-runs.sqlite
LOG_LEVEL=info
HEADLESS=true
```

3. Install Playwright browsers:
```bash
npx playwright install
```

4. Build the project:
```bash
npm run build
```

## Quick Start

### List Available Agents

```bash
npm run dev list
```

### Run an Agent Immediately

Check if a website is accessible:
```bash
npm run dev run check-website-status -- --args '{"url":"https://example.com"}'
```

Scrape latest articles from a website:
```bash
npm run dev run scrape-latest-articles -- --args '{"url":"https://news.ycombinator.com","limit":5}'
```

### Enqueue an Agent for Background Execution

```bash
# Enqueue a job
npm run dev enqueue check-website-status -- --args '{"url":"https://example.com"}'

# Start a worker to process jobs (in another terminal)
npm run worker
```

### View Run History

```bash
# View all runs
npm run dev history

# View runs for a specific agent
npm run dev history -- --agent check-website-status

# View details of a specific run
npm run dev show <run-id>
```

### View Statistics

```bash
npm run dev stats
```

## Built-in Agents

### 1. check-website-status

Checks if a website is accessible, measures load time, and captures a screenshot.

**Arguments:**
- `url` (required): The URL to check
- `timeout` (optional): Timeout in milliseconds (default: 30000)

**Example:**
```bash
npm run dev run check-website-status -- --args '{"url":"https://github.com","timeout":10000}'
```

### 2. scrape-latest-articles

Scrapes latest articles from a website using customizable CSS selectors.

**Arguments:**
- `url` (required): The URL of the website to scrape
- `articleSelector` (optional): CSS selector for article containers
- `titleSelector` (optional): CSS selector for article titles
- `linkSelector` (optional): CSS selector for article links
- `limit` (optional): Maximum number of articles to scrape (default: 10)

**Example:**
```bash
npm run dev run scrape-latest-articles -- --args '{"url":"https://news.ycombinator.com","limit":10}'
```

## Creating Custom Agents

Custom agents are easy to create! Here's a step-by-step guide:

### 1. Create Your Agent File

Create a new file in `src/agents/`, for example `src/agents/myCustomAgent.ts`:

```typescript
import { AgentDefinition, AgentContext, AgentResult } from '../core/types';

export const myCustomAgent: AgentDefinition = {
  id: 'my-custom-agent',
  name: 'My Custom Agent',
  description: 'Description of what your agent does',

  argsSchema: {
    url: {
      type: 'string',
      required: true,
      description: 'The URL to process'
    },
    // Add more argument definitions as needed
  },

  async run(context: AgentContext): Promise<AgentResult> {
    const { page, log, args } = context;

    try {
      log('Starting custom agent...');

      // Navigate to URL
      await page.goto(args.url as string);

      // Your automation logic here
      const title = await page.title();
      log(`Page title: ${title}`);

      // Return success result
      return {
        success: true,
        data: {
          title,
          url: args.url
        }
      };

    } catch (error: any) {
      log(`Error: ${error.message}`, 'error');
      return {
        success: false,
        error: error.message
      };
    }
  }
};
```

### 2. Register Your Agent

Add your agent to `src/agents/index.ts`:

```typescript
export { myCustomAgent } from './myCustomAgent';

import { myCustomAgent } from './myCustomAgent';
// ... other imports

export const builtInAgents: AgentDefinition[] = [
  checkWebsiteStatusAgent,
  scrapeLatestArticlesAgent,
  myCustomAgent  // Add your agent here
];
```

### 3. Use Your Agent

```bash
npm run build
npm run dev run my-custom-agent -- --args '{"url":"https://example.com"}'
```

## Agent Context API

When creating agents, you have access to the `AgentContext` object:

```typescript
interface AgentContext {
  browser: Browser;        // Playwright Browser instance
  page: Page;             // Playwright Page instance
  log: (message: string, level?: 'info' | 'warn' | 'error') => void;
  args: Record<string, any>;  // Arguments passed to the agent
}
```

## CLI Commands Reference

### `agent-kit list`
List all available agents

### `agent-kit run <agentName>`
Run an agent immediately

Options:
- `-a, --args <json>`: JSON string of arguments

### `agent-kit enqueue <agentName>`
Enqueue an agent for background execution

Options:
- `-a, --args <json>`: JSON string of arguments
- `-p, --priority <number>`: Job priority (higher = more important)
- `-d, --delay <ms>`: Delay before execution in milliseconds

### `agent-kit history`
View agent run history

Options:
- `-a, --agent <name>`: Filter by agent name
- `-l, --limit <number>`: Number of runs to show

### `agent-kit show <runId>`
Show details of a specific agent run

### `agent-kit stats`
View agent execution statistics

## Using as a Library

You can also use the agent kit programmatically in your own Node.js applications:

```typescript
import {
  agentRegistry,
  browserManager,
  storage,
  AgentRunner,
  builtInAgents
} from 'browser-automation-agent-kit';

// Register agents
agentRegistry.registerMany(builtInAgents);

// Create runner
const runner = new AgentRunner(browserManager, storage);

// Run an agent
const agent = agentRegistry.get('check-website-status');
const result = await runner.runAgent(agent, {
  url: 'https://example.com'
});

console.log(result);

// Clean up
await browserManager.close();
```

## Queue Worker

For background job processing, run the worker:

```bash
# Development
npm run worker

# Production
npm run build
npm run worker:prod
```

The worker will:
- Process jobs from the Redis queue
- Automatically retry failed jobs (3 attempts)
- Keep completed jobs for 24 hours
- Keep failed jobs for 7 days
- Support graceful shutdown (SIGTERM, SIGINT)

## Project Structure

```
browser-automation-agent-kit/
├── src/
│   ├── agents/              # Agent implementations
│   │   ├── checkWebsiteStatus.ts
│   │   ├── scrapeLatestArticles.ts
│   │   └── index.ts
│   ├── core/                # Core framework
│   │   ├── types.ts         # TypeScript types
│   │   ├── browserManager.ts # Browser lifecycle
│   │   ├── agentRunner.ts   # Agent execution
│   │   ├── agentRegistry.ts # Agent management
│   │   ├── storage.ts       # SQLite storage
│   │   └── logger.ts        # Logging utilities
│   ├── queue/               # Queue infrastructure
│   │   ├── queue.ts         # BullMQ setup
│   │   └── worker.ts        # Job worker
│   ├── cli.ts              # CLI implementation
│   └── index.ts            # Library exports
├── logs/                   # Log files
├── screenshots/            # Captured screenshots
├── agent-runs.sqlite      # Run history database
├── package.json
├── tsconfig.json
└── README.md
```

## Storage

Agent runs are stored in a SQLite database (`agent-runs.sqlite` by default). Each run includes:

- Unique run ID
- Agent name
- Arguments (JSON)
- Status (pending, running, success, failed, cancelled)
- Complete logs
- Result data
- Error messages
- Timestamps

## Logging

Logs are written to:
- Console (formatted, colorized)
- `logs/combined.log` (all logs)
- `logs/error.log` (errors only)
- Agent run records (per-run logs)

Configure log level via `LOG_LEVEL` environment variable.

## Integration with Other Repos

Other repositories can integrate with this agent kit in several ways:

### 1. Via CLI

```bash
# Install globally or use npx
npm install -g browser-automation-agent-kit

# Run from any repo
agent-kit run check-website-status --args '{"url":"https://example.com"}'
```

### 2. Via Queue

```typescript
import { agentQueue } from 'browser-automation-agent-kit';

// Enqueue a job
await agentQueue.add('check-website-status', {
  agentName: 'check-website-status',
  args: { url: 'https://example.com' }
});
```

### 3. As a Library

```typescript
import { agentRegistry, AgentRunner } from 'browser-automation-agent-kit';

// Use the agent framework directly
```

## Troubleshooting

### Redis Connection Issues

If you see Redis connection errors:
1. Make sure Redis is running: `redis-cli ping` should return `PONG`
2. Check your `.env` configuration
3. Verify Redis host and port are correct

### Playwright Installation

If browsers aren't installing:
```bash
npx playwright install chromium
```

### Headless Mode

To see the browser while developing, set in `.env`:
```
HEADLESS=false
```

## Future Enhancements

Potential additions:
- Web UI dashboard for viewing runs (Next.js)
- More built-in agents (form filling, data extraction, etc.)
- Agent scheduling with cron expressions
- Webhook notifications
- Screenshot comparison
- Parallel execution support
- Agent composition (chains/pipelines)

## License

MIT

## Contributing

Contributions are welcome! To add a new agent:

1. Create your agent file in `src/agents/`
2. Export it in `src/agents/index.ts`
3. Add it to `builtInAgents` array
4. Update this README with agent documentation
5. Submit a pull request

## Support

For issues and questions, please open an issue on GitHub.
