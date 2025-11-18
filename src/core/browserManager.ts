import { Browser, chromium, Page } from 'playwright';
import { BrowserConfig } from './types';
import { logger } from './logger';

/**
 * Manages browser lifecycle for agent runs
 */
export class BrowserManager {
  private browser?: Browser;
  private config: BrowserConfig;

  constructor(config: BrowserConfig = {}) {
    this.config = {
      headless: config.headless !== false,
      userAgent: config.userAgent,
      viewport: config.viewport || { width: 1920, height: 1080 }
    };
  }

  /**
   * Launch a new browser instance
   */
  async launch(): Promise<Browser> {
    if (this.browser) {
      logger.warn('Browser already launched, reusing existing instance');
      return this.browser;
    }

    logger.info('Launching browser...', {
      headless: this.config.headless,
      viewport: this.config.viewport
    });

    this.browser = await chromium.launch({
      headless: this.config.headless,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage'
      ]
    });

    logger.info('Browser launched successfully');
    return this.browser;
  }

  /**
   * Create a new page with default configuration
   */
  async createPage(): Promise<Page> {
    if (!this.browser) {
      await this.launch();
    }

    const context = await this.browser!.newContext({
      userAgent: this.config.userAgent,
      viewport: this.config.viewport
    });

    const page = await context.newPage();

    // Set default timeout
    page.setDefaultTimeout(30000);

    return page;
  }

  /**
   * Close the browser instance
   */
  async close(): Promise<void> {
    if (this.browser) {
      logger.info('Closing browser...');
      await this.browser.close();
      this.browser = undefined;
      logger.info('Browser closed');
    }
  }

  /**
   * Get the current browser instance
   */
  getBrowser(): Browser | undefined {
    return this.browser;
  }

  /**
   * Check if browser is running
   */
  isRunning(): boolean {
    return !!this.browser && this.browser.isConnected();
  }
}

/**
 * Global browser manager instance
 */
export const browserManager = new BrowserManager({
  headless: process.env.HEADLESS !== 'false'
});
