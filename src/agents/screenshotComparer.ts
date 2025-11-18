import { AgentDefinition, AgentContext, AgentResult } from '../core/types';
import { z } from 'zod';
import path from 'path';
import fs from 'fs';

/**
 * Agent for visual regression testing via screenshot comparison
 */
export const screenshotComparerAgent: AgentDefinition = {
  id: 'screenshot-comparer',
  name: 'Screenshot Comparer',
  description: 'Captures screenshots and compares them for visual regression testing',

  argsSchema: z.object({
    url: z.string().url('Must be a valid URL'),
    name: z.string().describe('Baseline name for this screenshot'),
    selector: z.string().optional().describe('Specific element selector to screenshot'),
    fullPage: z.boolean().optional().default(false),
    threshold: z.number().min(0).max(1).optional().default(0.1).describe('Difference threshold (0-1)'),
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

      // Create baseline and comparison directories
      const baselineDir = path.join(process.cwd(), 'screenshots', 'baseline');
      const currentDir = path.join(process.cwd(), 'screenshots', 'current');

      [baselineDir, currentDir].forEach(dir => {
        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
      });

      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const baselinePath = path.join(baselineDir, `${args.name}.png`);
      const currentPath = path.join(currentDir, `${args.name}-${timestamp}.png`);

      log(`Capturing screenshot...`);

      const screenshotOptions: any = {
        path: currentPath,
        fullPage: args.fullPage
      };

      // Take screenshot
      if (args.selector) {
        const element = page.locator(args.selector as string);
        await element.screenshot(screenshotOptions);
        log(`Captured element screenshot: ${args.selector}`);
      } else {
        await page.screenshot(screenshotOptions);
        log('Captured full page screenshot');
      }

      // Check if baseline exists
      const hasBaseline = fs.existsSync(baselinePath);
      let comparison: any = {
        hasBaseline,
        baselinePath: hasBaseline ? baselinePath : null,
        currentPath
      };

      if (!hasBaseline) {
        // Create baseline from current
        fs.copyFileSync(currentPath, baselinePath);
        log('No baseline found, created new baseline from current screenshot');
        comparison.action = 'baseline_created';
      } else {
        // Compare with baseline (simple file size comparison for now)
        // In production, you'd use a library like pixelmatch or odiff
        const baselineStats = fs.statSync(baselinePath);
        const currentStats = fs.statSync(currentPath);

        const sizeDiff = Math.abs(currentStats.size - baselineStats.size);
        const diffPercent = sizeDiff / baselineStats.size;

        comparison.baselineSizeBytes = baselineStats.size;
        comparison.currentSizeBytes = currentStats.size;
        comparison.sizeDifference = sizeDiff;
        comparison.differencePercent = diffPercent;
        comparison.threshold = args.threshold;
        comparison.passed = diffPercent <= (args.threshold as number);

        log(`Baseline size: ${baselineStats.size} bytes`);
        log(`Current size: ${currentStats.size} bytes`);
        log(`Difference: ${(diffPercent * 100).toFixed(2)}%`);
        log(`Threshold: ${((args.threshold as number) * 100).toFixed(2)}%`);
        log(`Result: ${comparison.passed ? 'PASSED' : 'FAILED'}`);

        comparison.action = 'compared';
      }

      return {
        success: true,
        data: {
          url: args.url,
          name: args.name,
          comparison,
          capturedAt: new Date().toISOString()
        },
        screenshots: [currentPath],
        metadata: {
          testType: 'visual-regression'
        }
      };

    } catch (error: any) {
      log(`Error in screenshot comparison: ${error.message}`, 'error');
      return {
        success: false,
        error: error.message
      };
    }
  }
};
