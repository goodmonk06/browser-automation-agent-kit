#!/usr/bin/env ts-node
/**
 * Seed database with sample data
 * Usage: npm run seed
 */

import { storage } from '../core/storage';
import { logger } from '../core/logger';

async function seed() {
  logger.info('Starting database seed...');

  try {
    // Create tags
    logger.info('Creating tags...');
    const monitoringTag = await storage.createTag('monitoring', '#2563eb');
    const scrapingTag = await storage.createTag('scraping', '#16a34a');
    const testingTag = await storage.createTag('testing', '#ea580c');
    const automationTag = await storage.createTag('automation', '#9333ea');

    logger.info(`Created ${4} tags`);

    // Create templates
    logger.info('Creating templates...');

    await storage.createTemplate({
      agentName: 'check-website-status',
      name: 'Check Production Site',
      description: 'Monitor production website health',
      argsJson: JSON.stringify({
        url: 'https://example.com',
        timeout: 10000
      }),
      tags: [monitoringTag.id, automationTag.id]
    });

    await storage.createTemplate({
      agentName: 'check-website-status',
      name: 'Check Staging Site',
      description: 'Monitor staging environment',
      argsJson: JSON.stringify({
        url: 'https://staging.example.com',
        timeout: 10000
      }),
      tags: [monitoringTag.id]
    });

    await storage.createTemplate({
      agentName: 'scrape-latest-articles',
      name: 'Scrape HN Front Page',
      description: 'Get latest articles from Hacker News',
      argsJson: JSON.stringify({
        url: 'https://news.ycombinator.com',
        limit: 10
      }),
      tags: [scrapingTag.id, automationTag.id]
    });

    await storage.createTemplate({
      agentName: 'data-extractor',
      name: 'Extract Product Prices',
      description: 'Extract product information from e-commerce site',
      argsJson: JSON.stringify({
        url: 'https://example.com/products',
        schema: {
          title: {
            selector: 'h1.product-title',
            transform: 'trim'
          },
          price: {
            selector: '.price',
            transform: 'number'
          },
          availability: {
            selector: '.stock-status'
          }
        }
      }),
      tags: [scrapingTag.id, automationTag.id]
    });

    await storage.createTemplate({
      agentName: 'form-filler',
      name: 'Submit Contact Form',
      description: 'Fill out and submit contact form',
      argsJson: JSON.stringify({
        url: 'https://example.com/contact',
        fields: {
          'input[name="name"]': 'John Doe',
          'input[name="email"]': 'john@example.com',
          'textarea[name="message"]': 'This is a test message'
        },
        submitSelector: 'button[type="submit"]'
      }),
      tags: [automationTag.id, testingTag.id]
    });

    logger.info('Created 5 templates');

    // Create schedules
    logger.info('Creating schedules...');

    await storage.createSchedule({
      agentName: 'check-website-status',
      name: 'Hourly Production Check',
      description: 'Check production site every hour',
      cronExpression: '0 * * * *',
      timezone: 'UTC',
      argsJson: JSON.stringify({
        url: 'https://example.com',
        timeout: 10000
      }),
      enabled: false // Disabled by default
    });

    await storage.createSchedule({
      agentName: 'scrape-latest-articles',
      name: 'Daily HN Scrape',
      description: 'Scrape Hacker News once per day',
      cronExpression: '0 9 * * *',
      timezone: 'America/New_York',
      argsJson: JSON.stringify({
        url: 'https://news.ycombinator.com',
        limit: 20
      }),
      enabled: false
    });

    await storage.createSchedule({
      agentName: 'link-validator',
      name: 'Weekly Link Check',
      description: 'Validate all links on homepage weekly',
      cronExpression: '0 0 * * 0',
      timezone: 'UTC',
      argsJson: JSON.stringify({
        url: 'https://example.com'
      }),
      enabled: false
    });

    logger.info('Created 3 schedules');

    // Create notification configs
    logger.info('Creating notification configs...');

    await storage.createNotification({
      name: 'Webhook - Slack',
      type: 'webhook',
      config: JSON.stringify({
        url: 'https://hooks.slack.com/services/YOUR/WEBHOOK/URL',
        method: 'POST'
      }),
      events: [
        'agent.run.failed',
        'schedule.failed',
        'system.error'
      ],
      enabled: false
    });

    await storage.createNotification({
      name: 'Console Notifications',
      type: 'console',
      config: JSON.stringify({
        enabled: true,
        useColors: true
      }),
      events: [
        'agent.run.started',
        'agent.run.completed',
        'agent.run.failed'
      ],
      enabled: true
    });

    logger.info('Created 2 notification configs');

    logger.info('\n✓ Database seeded successfully!');
    logger.info('\nSummary:');
    logger.info(`  - 4 tags`);
    logger.info(`  - 5 templates`);
    logger.info(`  - 3 schedules (disabled)`);
    logger.info(`  - 2 notification configs`);
    logger.info('\nView your data with:');
    logger.info('  npm run dev template list');
    logger.info('  npm run dev schedule list');

  } catch (error: any) {
    logger.error(`Seed failed: ${error.message}`);
    process.exit(1);
  }

  process.exit(0);
}

seed();
