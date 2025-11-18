import { AgentDefinition, AgentContext, AgentResult } from '../core/types';
import { z } from 'zod';

/**
 * Transform extracted value based on transformation type
 */
function transformValue(value: string, transform?: string): any {
  if (!transform) return value;

  switch (transform) {
    case 'trim':
      return value.trim();
    case 'lowercase':
      return value.toLowerCase();
    case 'uppercase':
      return value.toUpperCase();
    case 'number':
      return parseFloat(value.replace(/[^0-9.-]/g, ''));
    case 'json':
      try {
        return JSON.parse(value);
      } catch {
        return value;
      }
    default:
      return value;
  }
}

/**
 * Agent to extract structured data from web pages
 */
export const dataExtractorAgent: AgentDefinition = {
  id: 'data-extractor',
  name: 'Data Extractor',
  description: 'Extracts structured data from web pages using CSS selectors and schemas',

  argsSchema: z.object({
    url: z.string().url('Must be a valid URL'),
    schema: z.record(z.string(), z.object({
      selector: z.string(),
      attribute: z.string().optional(),
      multiple: z.boolean().optional().default(false),
      transform: z.enum(['trim', 'lowercase', 'uppercase', 'number', 'json']).optional()
    })).describe('Extraction schema defining fields and their selectors'),
    waitForSelector: z.string().optional().describe('Wait for specific element before extraction'),
    timeout: z.number().positive().optional().default(30000)
  }),

  async run(context: AgentContext): Promise<AgentResult> {
    const { page, log, args } = context;

    try {
      log(`Navigating to: ${args.url}`);
      await page.goto(args.url as string, {
        waitUntil: 'networkidle',
        timeout: args.timeout as number
      });

      // Wait for specific selector if provided
      if (args.waitForSelector) {
        log(`Waiting for selector: ${args.waitForSelector}`);
        await page.waitForSelector(args.waitForSelector as string, {
          timeout: args.timeout as number
        });
      }

      const schema = args.schema as Record<string, any>;
      const extracted: Record<string, any> = {};
      const errors: Record<string, string> = {};

      log(`Extracting data for ${Object.keys(schema).length} fields...`);

      // Extract each field according to schema
      for (const [fieldName, config] of Object.entries(schema)) {
        try {
          log(`Extracting field: ${fieldName}`);

          const locator = page.locator(config.selector);

          let value: any;

          if (config.multiple) {
            // Extract multiple elements
            const count = await locator.count();
            const values: any[] = [];

            for (let i = 0; i < count; i++) {
              const element = locator.nth(i);
              let val = config.attribute
                ? await element.getAttribute(config.attribute)
                : await element.textContent();

              if (val) {
                values.push(transformValue(val, config.transform));
              }
            }

            value = values;
          } else {
            // Extract single element
            const element = locator.first();
            let val = config.attribute
              ? await element.getAttribute(config.attribute)
              : await element.textContent();

            value = val ? transformValue(val, config.transform) : null;
          }

          extracted[fieldName] = value;
          log(`  Extracted: ${Array.isArray(value) ? value.length + ' items' : value}`);

        } catch (error: any) {
          log(`  Error extracting ${fieldName}: ${error.message}`, 'warn');
          errors[fieldName] = error.message;
          extracted[fieldName] = null;
        }
      }

      const successCount = Object.keys(extracted).filter(k => extracted[k] !== null).length;
      const totalCount = Object.keys(schema).length;

      log(`Extraction complete: ${successCount}/${totalCount} fields extracted successfully`);

      return {
        success: true,
        data: {
          url: args.url,
          extracted,
          errors: Object.keys(errors).length > 0 ? errors : undefined,
          stats: {
            totalFields: totalCount,
            successfulFields: successCount,
            failedFields: totalCount - successCount
          },
          extractedAt: new Date().toISOString()
        },
        metadata: {
          schemaFields: Object.keys(schema)
        }
      };

    } catch (error: any) {
      log(`Error extracting data: ${error.message}`, 'error');
      return {
        success: false,
        error: error.message
      };
    }
  }
};
