# Browser Automation Agent Kit

A production-ready framework for defining and running browser automation tasks ("agents") with comprehensive logging, scheduling, and queue-based execution.

## Overview

The Browser Automation Agent Kit provides a structured approach to browser automation by treating automation tasks as reusable "agents." Each agent encapsulates a specific automation workflow (e.g., checking website status, scraping articles) and can be executed immediately via CLI or queued for background processing.

### Key Features

- **Agent-Based Architecture**: Define reusable, testable automation tasks
- **Type-Safe with Validation**: Full TypeScript support with Zod schema validation
- **Multiple Execution Modes**: Direct CLI execution or queue-based background processing
- **Persistent Storage**: SQLite-based tracking of all agent runs with comprehensive logging
- **Production Ready**: Docker support, comprehensive tests, error handling
- **Extensible**: Easy to add custom agents for your specific needs

## Tech Stack

- **Runtime**: Node.js 20+ with TypeScript
- **Browser Automation**: Playwright (Chromium)
- **Queue System**: BullMQ + Redis
- **Storage**: SQLite (better-sqlite3)
- **Validation**: Zod
- **Testing**: Vitest
- **CLI**: Commander.js
- **Logging**: Winston

## Domain Model

### Core Entities

```
AgentDefinition
├── id: unique identifier
├── name: human-readable name
├── description: what the agent does
├── argsSchema: Zod schema for validation
└── run(): async execution function

AgentRun (persisted)
├── id: UUID
├── agentName: which agent was run
├── argsJson: arguments passed
├── status: pending | running | success | failed
├── logs: complete execution logs
├── result: JSON result data
├── startedAt: timestamp
└── finishedAt: timestamp
```

### Built-in Agents

1. **check-website-status**: Monitors website accessibility, measures performance, captures screenshots
2. **scrape-latest-articles**: Generic article scraper with customizable CSS selectors

## Getting Started

### Requirements

- Node.js 20+
- Redis (for queue functionality)
- Docker & Docker Compose (optional, recommended)

### Local Setup

1. **Clone and install dependencies**:
   ```bash
   git clone <repository-url>
   cd browser-automation-agent-kit
   npm install
   ```

2. **Configure environment**:
   ```bash
   cp .env.example .env
   # Edit .env as needed
   ```

3. **Install Playwright browsers**:
   ```bash
   npx playwright install chromium
   ```

4. **Build the project**:
   ```bash
   npm run build
   ```

5. **Run your first agent**:
   ```bash
   # List available agents
   npm run dev list

   # Run an agent
   npm run demo:check-website
   ```

### Docker Setup (Recommended)

1. **Start all services**:
   ```bash
   docker-compose up -d
   ```

   This starts:
   - Redis (queue backend)
   - Agent Kit CLI
   - Background worker

2. **Run an agent via Docker**:
   ```bash
   docker-compose run agent-kit npm start run check-website-status -- --args '{"url":"https://example.com"}'
   ```

3. **View logs**:
   ```bash
   docker-compose logs -f worker
   ```

## Example Flow: Website Status Monitoring

This demonstrates the complete vertical slice from agent execution to result retrieval.

### 1. Run the Agent

```bash
npm run dev run check-website-status -- --args '{"url":"https://example.com"}'
```

### 2. What Happens

1. **Validation**: Arguments are validated against Zod schema
2. **Browser Launch**: Playwright launches Chromium in headless mode
3. **Execution**: Agent navigates to URL, measures performance, captures screenshot
4. **Storage**: Run details, logs, and results saved to SQLite
5. **Cleanup**: Browser closes, resources released

### 3. View Results

```bash
# See run history
npm run dev history

# View specific run details
npm run dev show <run-id>

# Check statistics
npm run dev stats
```

### 4. Background Processing (Optional)

```bash
# Enqueue a job
npm run dev enqueue check-website-status -- --args '{"url":"https://example.com"}'

# Start worker (in another terminal)
npm run worker
```

## CLI Commands

### Core Commands

```bash
# List all available agents
npm run dev list

# Run an agent immediately
npm run dev run <agent-name> -- --args '{"key":"value"}'

# Enqueue for background execution
npm run dev enqueue <agent-name> -- --args '{"key":"value"}'

# View run history
npm run dev history [--agent <name>] [--limit <n>]

# Show run details
npm run dev show <run-id>

# View statistics
npm run dev stats
```

### Development Commands

```bash
# Run tests
npm test                # Run all tests
npm run test:watch      # Watch mode
npm run test:coverage   # With coverage

# Linting
npm run lint            # Type check

# Build
npm run build           # Compile TypeScript

# Demo scripts
npm run demo:check-website  # Check example.com
npm run demo:scrape         # Scrape Hacker News
```

## Creating Custom Agents

### 1. Create Agent File

Create `src/agents/myAgent.ts`:

```typescript
import { AgentDefinition, AgentContext, AgentResult } from '../core/types';
import { z } from 'zod';

export const myAgent: AgentDefinition = {
  id: 'my-agent',
  name: 'My Custom Agent',
  description: 'What your agent does',

  // Validation schema
  argsSchema: z.object({
    url: z.string().url(),
    count: z.number().positive().max(100).default(10)
  }),

  // Execution logic
  async run(context: AgentContext): Promise<AgentResult> {
    const { page, log, args } = context;

    try {
      log(`Starting...`);

      await page.goto(args.url);
      log(`Navigated to ${args.url}`);

      // Your automation logic here
      const title = await page.title();

      return {
        success: true,
        data: { title, url: args.url }
      };
    } catch (error: any) {
      log(`Error: ${error.message}`, 'error');
      return { success: false, error: error.message };
    }
  }
};
```

### 2. Register Agent

In `src/agents/index.ts`:

```typescript
export { myAgent } from './myAgent';
import { myAgent } from './myAgent';

export const builtInAgents: AgentDefinition[] = [
  checkWebsiteStatusAgent,
  scrapeLatestArticlesAgent,
  myAgent  // Add here
];
```

### 3. Use Your Agent

```bash
npm run build
npm run dev run my-agent -- --args '{"url":"https://example.com","count":5}'
```

## Programmatic Usage

You can also use the framework as a library:

```typescript
import {
  agentRegistry,
  browserManager,
  storage,
  AgentRunner,
  checkWebsiteStatusAgent
} from 'browser-automation-agent-kit';

// Register agents
agentRegistry.register(checkWebsiteStatusAgent);

// Create runner
const runner = new AgentRunner(browserManager, storage);

// Execute
const agent = agentRegistry.get('check-website-status');
const result = await runner.runAgent(agent, {
  url: 'https://example.com'
});

console.log(result);

// Cleanup
await browserManager.close();
storage.close();
```

See `examples/programmatic-usage.ts` for a complete example.

## Testing

The project includes comprehensive tests covering:

- **Agent Registry**: Registration, retrieval, lifecycle
- **Storage**: CRUD operations, filtering, statistics
- **Validation**: Zod schema validation, error handling, defaults

```bash
npm test                    # Run all tests
npm run test:watch          # Watch mode
npm run test:coverage       # Coverage report
```

All tests use in-memory/temporary databases and mock browsers where appropriate.

## Environment Variables

```env
# Redis (for queue functionality)
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=

# Database
DATABASE_PATH=./agent-runs.sqlite

# Logging
LOG_LEVEL=info              # debug | info | warn | error

# Browser
HEADLESS=true               # Run browser in headless mode
```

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
│   │   ├── agentRegistry.ts # Agent management
│   │   ├── agentRunner.ts   # Execution engine
│   │   ├── browserManager.ts # Browser lifecycle
│   │   ├── storage.ts       # SQLite persistence
│   │   ├── logger.ts        # Logging utilities
│   │   └── __tests__/       # Unit tests
│   ├── queue/               # Queue infrastructure
│   │   ├── queue.ts         # BullMQ setup
│   │   └── worker.ts        # Background worker
│   ├── cli.ts              # CLI implementation
│   └── index.ts            # Library exports
├── examples/                # Usage examples
├── logs/                   # Log files
├── screenshots/            # Captured screenshots
├── docker-compose.yml      # Docker orchestration
├── Dockerfile              # Container definition
├── vitest.config.ts        # Test configuration
└── agent-runs.sqlite       # SQLite database
```

## Storage

All agent runs are persisted to SQLite with:

- Unique run ID
- Agent name and arguments
- Complete execution logs
- Success/failure status
- Result data
- Error messages
- Timestamps

Query runs programmatically:

```typescript
import { storage } from 'browser-automation-agent-kit';

const runs = storage.getAllRuns('check-website-status', 10);
const stats = storage.getStats();
```

## Future Extensions

Potential enhancements for production deployments:

### Near-term
- [ ] Add more built-in agents (form filling, PDF generation, data extraction)
- [ ] Implement cron-based scheduling
- [ ] Add webhook notifications for run completion
- [ ] Screenshot comparison and visual regression testing
- [ ] Metrics and monitoring integration (Prometheus, Datadog)

### Long-term
- [ ] Web dashboard (Next.js) for viewing runs and managing agents
- [ ] Agent composition and pipelines
- [ ] Distributed execution across multiple workers
- [ ] Cloud storage integration for screenshots/artifacts
- [ ] Advanced retry strategies and circuit breakers
- [ ] Agent marketplace/plugin system

## Troubleshooting

### Redis Connection Issues

**Problem**: `ECONNREFUSED 127.0.0.1:6379`

**Solution**:
```bash
# Check Redis is running
redis-cli ping  # Should return PONG

# Or use Docker
docker-compose up redis -d
```

### Playwright Browser Not Found

**Problem**: `browserType.launch: Executable doesn't exist`

**Solution**:
```bash
npx playwright install chromium
```

### TypeScript Errors

**Problem**: Type errors during development

**Solution**:
```bash
npm run lint  # Check for type errors
npm run build # Compile and catch errors
```

## Contributing

Contributions welcome! To add a new agent:

1. Create agent file in `src/agents/`
2. Add Zod schema for validation
3. Export from `src/agents/index.ts`
4. Add to `builtInAgents` array
5. Add tests in `src/core/__tests__/`
6. Update README
7. Submit pull request

## License

MIT

## Support

For issues and questions:
- Open an issue on GitHub
- Check existing documentation
- Review examples in `examples/`
