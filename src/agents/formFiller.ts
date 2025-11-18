import { AgentDefinition, AgentContext, AgentResult } from '../core/types';
import { z } from 'zod';

/**
 * Agent to fill and submit forms automatically
 */
export const formFillerAgent: AgentDefinition = {
  id: 'form-filler',
  name: 'Form Filler',
  description: 'Automatically fills and submits web forms with provided data',

  argsSchema: z.object({
    url: z.string().url('Must be a valid URL'),
    fields: z.record(z.string(), z.any()).describe('Field selectors and values'),
    submitSelector: z.string().optional().describe('Submit button selector'),
    waitForNavigation: z.boolean().optional().default(true),
    timeout: z.number().positive().optional().default(30000)
  }),

  async run(context: AgentContext): Promise<AgentResult> {
    const { page, log, args } = context;

    try {
      log(`Navigating to: ${args.url}`);
      await page.goto(args.url as string, { waitUntil: 'networkidle', timeout: args.timeout as number });

      const fields = args.fields as Record<string, any>;
      const fieldCount = Object.keys(fields).length;
      log(`Found ${fieldCount} fields to fill`);

      // Fill each field
      for (const [selector, value] of Object.entries(fields)) {
        try {
          log(`Filling field: ${selector}`);

          const element = await page.locator(selector).first();
          const tagName = await element.evaluate((el: any) => el.tagName.toLowerCase());

          if (tagName === 'select') {
            await element.selectOption(value);
          } else if (tagName === 'input') {
            const inputType = await element.evaluate((el: any) => el.type);
            if (inputType === 'checkbox' || inputType === 'radio') {
              if (value) {
                await element.check();
              } else {
                await element.uncheck();
              }
            } else {
              await element.fill(String(value));
            }
          } else if (tagName === 'textarea') {
            await element.fill(String(value));
          } else {
            await element.fill(String(value));
          }

          log(`Successfully filled: ${selector}`);
        } catch (error: any) {
          log(`Error filling ${selector}: ${error.message}`, 'warn');
        }
      }

      // Submit form if selector provided
      let submitted = false;
      if (args.submitSelector) {
        try {
          log(`Submitting form with selector: ${args.submitSelector}`);

          if (args.waitForNavigation) {
            await Promise.all([
              page.waitForNavigation({ waitUntil: 'networkidle', timeout: args.timeout as number }),
              page.locator(args.submitSelector as string).click()
            ]);
          } else {
            await page.locator(args.submitSelector as string).click();
            await page.waitForTimeout(1000);
          }

          submitted = true;
          log('Form submitted successfully');
        } catch (error: any) {
          log(`Error submitting form: ${error.message}`, 'error');
        }
      }

      const finalUrl = page.url();

      return {
        success: true,
        data: {
          url: args.url,
          finalUrl,
          fieldsFilled: fieldCount,
          submitted,
          completedAt: new Date().toISOString()
        },
        metadata: {
          formAction: submitted ? 'submitted' : 'filled'
        }
      };

    } catch (error: any) {
      log(`Error filling form: ${error.message}`, 'error');
      return {
        success: false,
        error: error.message
      };
    }
  }
};
