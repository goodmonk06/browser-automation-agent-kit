import { AgentDefinition, AgentContext, AgentResult } from '../core/types';
import path from 'path';
import fs from 'fs';

/**
 * Agent to check website status and performance
 */
export const checkWebsiteStatusAgent: AgentDefinition = {
  id: 'check-website-status',
  name: 'Check Website Status',
  description: 'Checks if a website is accessible, measures load time, and captures a screenshot',

  argsSchema: {
    url: {
      type: 'string',
      required: true,
      description: 'The URL to check'
    },
    timeout: {
      type: 'number',
      required: false,
      description: 'Timeout in milliseconds (default: 30000)'
    }
  },

  async run(context: AgentContext): Promise<AgentResult> {
    const { page, log, args } = context;
    const url = args.url as string;
    const timeout = (args.timeout as number) || 30000;

    if (!url) {
      return {
        success: false,
        error: 'URL is required'
      };
    }

    try {
      log(`Checking website: ${url}`);

      // Measure load time
      const startTime = Date.now();

      const response = await page.goto(url, {
        waitUntil: 'networkidle',
        timeout
      });

      const loadTime = Date.now() - startTime;

      if (!response) {
        return {
          success: false,
          error: 'Failed to get response from website'
        };
      }

      const status = response.status();
      const statusText = response.statusText();

      log(`Response: ${status} ${statusText}`);
      log(`Load time: ${loadTime}ms`);

      // Get page title
      const title = await page.title();
      log(`Page title: ${title}`);

      // Take screenshot
      const screenshotDir = path.join(process.cwd(), 'screenshots');
      if (!fs.existsSync(screenshotDir)) {
        fs.mkdirSync(screenshotDir, { recursive: true });
      }

      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const screenshotPath = path.join(screenshotDir, `status-check-${timestamp}.png`);

      await page.screenshot({ path: screenshotPath, fullPage: false });
      log(`Screenshot saved: ${screenshotPath}`);

      // Get some performance metrics
      const performanceMetrics = await page.evaluate(() => {
        const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
        return {
          domContentLoaded: navigation.domContentLoadedEventEnd - navigation.domContentLoadedEventStart,
          loadComplete: navigation.loadEventEnd - navigation.loadEventStart,
          domInteractive: navigation.domInteractive - navigation.fetchStart
        };
      });

      log(`Performance metrics: ${JSON.stringify(performanceMetrics, null, 2)}`);

      const isSuccess = status >= 200 && status < 400;

      return {
        success: isSuccess,
        data: {
          url,
          status,
          statusText,
          title,
          loadTime,
          performanceMetrics,
          timestamp: new Date().toISOString()
        },
        screenshots: [screenshotPath],
        metadata: {
          checkedAt: new Date().toISOString()
        }
      };

    } catch (error: any) {
      log(`Error checking website: ${error.message}`, 'error');
      return {
        success: false,
        error: error.message || 'Unknown error occurred'
      };
    }
  }
};
