/**
 * Example: Creating a custom agent
 *
 * This example shows how to create your own browser automation agent.
 *
 * To use this agent:
 * 1. Copy this file to src/agents/customAgent.ts
 * 2. Export it from src/agents/index.ts
 * 3. Add it to the builtInAgents array
 * 4. Rebuild and run: npm run build && npm start run custom-agent --args '{"url":"..."}'
 */

import { AgentDefinition, AgentContext, AgentResult } from '../src/core/types';
import { z } from 'zod';

export const customAgent: AgentDefinition = {
  id: 'custom-agent',
  name: 'Custom Agent',
  description: 'A custom agent that demonstrates how to create your own automation',

  // Define validation schema for arguments
  argsSchema: z.object({
    url: z.string().url('Must be a valid URL'),
    selector: z.string().optional().default('h1'),
    waitTime: z.number().positive().optional().default(1000)
  }),

  async run(context: AgentContext): Promise<AgentResult> {
    const { page, log, args } = context;

    try {
      log(`Navigating to: ${args.url}`);

      // Navigate to the URL
      await page.goto(args.url as string, {
        waitUntil: 'domcontentloaded',
        timeout: 30000
      });

      log(`Page loaded successfully`);

      // Wait a bit for dynamic content
      await page.waitForTimeout(args.waitTime as number);

      // Extract data using the selector
      const elements = await page.locator(args.selector as string).allTextContents();

      log(`Found ${elements.length} elements matching selector '${args.selector}'`);

      // Get page metadata
      const title = await page.title();
      const url = page.url();

      // Return success with extracted data
      return {
        success: true,
        data: {
          url,
          title,
          selector: args.selector,
          elements,
          count: elements.length
        },
        metadata: {
          completedAt: new Date().toISOString()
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
