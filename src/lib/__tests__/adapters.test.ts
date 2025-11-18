import { describe, it, expect, beforeEach } from 'vitest';
import { ConsoleNotificationAdapter } from '../adapters/notifications/ConsoleNotificationAdapter';
import { WebhookNotificationAdapter } from '../adapters/notifications/WebhookNotificationAdapter';
import { ConsoleMetricsAdapter } from '../adapters/metrics/ConsoleMetricsAdapter';
import { NotificationEvent } from '../adapters/notifications/INotificationAdapter';
import { MetricType } from '../adapters/metrics/IMetricsAdapter';

describe('Notification Adapters', () => {
  describe('ConsoleNotificationAdapter', () => {
    let adapter: ConsoleNotificationAdapter;

    beforeEach(async () => {
      adapter = new ConsoleNotificationAdapter();
      await adapter.initialize({ enabled: true });
    });

    it('should initialize successfully', async () => {
      expect(adapter.type).toBe('console');
      expect(adapter.name).toBe('Console Notifications');
      expect(await adapter.isHealthy()).toBe(true);
    });

    it('should send notifications', async () => {
      const result = await adapter.send({
        event: NotificationEvent.AGENT_RUN_STARTED,
        title: 'Test Notification',
        message: 'This is a test',
        severity: 'info',
        timestamp: new Date()
      });

      expect(result.success).toBe(true);
      expect(result.messageId).toBeDefined();
    });

    it('should handle different severity levels', async () => {
      const severities = ['info', 'warning', 'error', 'critical'] as const;

      for (const severity of severities) {
        const result = await adapter.send({
          event: NotificationEvent.AGENT_RUN_STARTED,
          title: `${severity} notification`,
          message: 'Test message',
          severity,
          timestamp: new Date()
        });

        expect(result.success).toBe(true);
      }
    });

    it('should test adapter', async () => {
      const result = await adapter.test();
      expect(result).toBe(true);
    });

    it('should dispose cleanly', async () => {
      await expect(adapter.dispose()).resolves.not.toThrow();
    });
  });

  describe('WebhookNotificationAdapter', () => {
    let adapter: WebhookNotificationAdapter;

    beforeEach(async () => {
      adapter = new WebhookNotificationAdapter();
    });

    it('should initialize with config', async () => {
      await adapter.initialize({
        url: 'https://example.com/webhook',
        method: 'POST'
      });

      expect(await adapter.isHealthy()).toBe(true);
    });

    it('should fail without URL', async () => {
      await expect(adapter.initialize({})).rejects.toThrow('Webhook URL is required');
    });

    it('should return error when not initialized', async () => {
      const result = await adapter.send({
        event: NotificationEvent.AGENT_RUN_STARTED,
        title: 'Test',
        message: 'Test message',
        timestamp: new Date()
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain('not initialized');
    });
  });
});

describe('Metrics Adapters', () => {
  describe('ConsoleMetricsAdapter', () => {
    let adapter: ConsoleMetricsAdapter;

    beforeEach(async () => {
      adapter = new ConsoleMetricsAdapter();
      await adapter.initialize({ enabled: true });
    });

    it('should initialize successfully', async () => {
      expect(adapter.type).toBe('console');
      expect(adapter.name).toBe('Console Metrics');
      expect(await adapter.isHealthy()).toBe(true);
    });

    it('should record counter metrics', async () => {
      const result = await adapter.incrementCounter('test.counter', 5);
      expect(result.success).toBe(true);

      const metrics = adapter.getRecentMetrics('test.counter');
      expect(metrics.length).toBe(1);
      expect(metrics[0].value).toBe(5);
      expect(metrics[0].type).toBe(MetricType.COUNTER);
    });

    it('should record gauge metrics', async () => {
      const result = await adapter.setGauge('test.gauge', 100);
      expect(result.success).toBe(true);

      const metrics = adapter.getRecentMetrics('test.gauge');
      expect(metrics.length).toBe(1);
      expect(metrics[0].value).toBe(100);
      expect(metrics[0].type).toBe(MetricType.GAUGE);
    });

    it('should record histogram metrics', async () => {
      const result = await adapter.recordHistogram('test.histogram', 250);
      expect(result.success).toBe(true);

      const metrics = adapter.getRecentMetrics('test.histogram');
      expect(metrics.length).toBe(1);
      expect(metrics[0].value).toBe(250);
    });

    it('should record metrics with labels', async () => {
      const result = await adapter.incrementCounter('test.labeled', 1, {
        env: 'test',
        region: 'us-east-1'
      });

      expect(result.success).toBe(true);
      const metrics = adapter.getRecentMetrics('test.labeled');
      expect(metrics[0].labels).toEqual({
        env: 'test',
        region: 'us-east-1'
      });
    });

    it('should flush metrics', async () => {
      await adapter.incrementCounter('test.flush', 1);
      await expect(adapter.flush()).resolves.not.toThrow();
    });

    it('should respect buffer size limit', async () => {
      const adapter2 = new ConsoleMetricsAdapter();
      await adapter2.initialize({ bufferSize: 5 });

      // Add more metrics than buffer size
      for (let i = 0; i < 10; i++) {
        await adapter2.incrementCounter('test.buffer', 1);
      }

      const metrics = adapter2.getRecentMetrics();
      expect(metrics.length).toBeLessThanOrEqual(5);
    });

    it('should dispose cleanly', async () => {
      await expect(adapter.dispose()).resolves.not.toThrow();
    });
  });
});
