import { AgentDefinition, AgentContext, AgentResult } from '../core/types';
import { z } from 'zod';

/**
 * Agent to validate all links on a web page
 */
export const linkValidatorAgent: AgentDefinition = {
  id: 'link-validator',
  name: 'Link Validator',
  description: 'Crawls and validates all links on a page, checking for broken links',

  argsSchema: z.object({
    url: z.string().url('Must be a valid URL'),
    checkExternal: z.boolean().optional().default(true).describe('Check external links'),
    timeout: z.number().positive().optional().default(30000),
    maxLinks: z.number().positive().optional().default(100).describe('Maximum links to check')
  }),

  async run(context: AgentContext): Promise<AgentResult> {
    const { page, log, args } = context;

    try {
      log(`Navigating to: ${args.url}`);
      await page.goto(args.url as string, {
        waitUntil: 'networkidle',
        timeout: args.timeout as number
      });

      log('Extracting all links from page...');

      // Extract all links
      const links = await page.evaluate(() => {
        const anchors = Array.from(document.querySelectorAll('a[href]'));
        return anchors.map(a => ({
          href: (a as HTMLAnchorElement).href,
          text: a.textContent?.trim() || '',
          rel: a.getAttribute('rel') || ''
        }));
      });

      const baseUrl = new URL(args.url as string);
      const maxLinks = args.maxLinks as number;
      const checkExternal = args.checkExternal as boolean;

      log(`Found ${links.length} links on page`);

      // Categorize links
      const internal: any[] = [];
      const external: any[] = [];
      const mailto: any[] = [];
      const tel: any[] = [];
      const other: any[] = [];

      links.forEach(link => {
        try {
          const url = new URL(link.href);

          if (url.protocol === 'mailto:') {
            mailto.push(link);
          } else if (url.protocol === 'tel:') {
            tel.push(link);
          } else if (url.host === baseUrl.host) {
            internal.push(link);
          } else {
            external.push(link);
          }
        } catch {
          other.push(link);
        }
      });

      log(`Categorized: ${internal.length} internal, ${external.length} external, ${mailto.length} mailto, ${tel.length} tel`);

      // Validate links (limit to maxLinks)
      const toCheck = [
        ...internal.slice(0, maxLinks / 2),
        ...(checkExternal ? external.slice(0, maxLinks / 2) : [])
      ];

      log(`Checking ${toCheck.length} links...`);

      const results: any[] = [];
      const broken: any[] = [];
      const working: any[] = [];

      for (const link of toCheck.slice(0, maxLinks)) {
        try {
          log(`Checking: ${link.href.substring(0, 60)}...`);

          const response = await page.request.get(link.href, {
            timeout: 10000,
            maxRedirects: 5
          });

          const status = response.status();
          const result = {
            url: link.href,
            text: link.text,
            status,
            ok: response.ok(),
            type: internal.includes(link) ? 'internal' : 'external'
          };

          results.push(result);

          if (response.ok()) {
            working.push(result);
          } else {
            broken.push(result);
            log(`  ✗ ${status} - ${link.href}`, 'warn');
          }

        } catch (error: any) {
          const result = {
            url: link.href,
            text: link.text,
            status: 0,
            error: error.message,
            ok: false,
            type: internal.includes(link) ? 'internal' : 'external'
          };

          results.push(result);
          broken.push(result);
          log(`  ✗ ERROR - ${link.href}: ${error.message}`, 'error');
        }
      }

      log(`\nValidation complete:`);
      log(`  Working: ${working.length}`);
      log(`  Broken: ${broken.length}`);
      log(`  Total checked: ${results.length}`);

      return {
        success: true,
        data: {
          url: args.url,
          summary: {
            totalLinks: links.length,
            internal: internal.length,
            external: external.length,
            mailto: mailto.length,
            tel: tel.length,
            checked: results.length,
            working: working.length,
            broken: broken.length
          },
          brokenLinks: broken,
          allResults: results,
          validatedAt: new Date().toISOString()
        },
        metadata: {
          checkExternal,
          maxLinks
        }
      };

    } catch (error: any) {
      log(`Error validating links: ${error.message}`, 'error');
      return {
        success: false,
        error: error.message
      };
    }
  }
};
