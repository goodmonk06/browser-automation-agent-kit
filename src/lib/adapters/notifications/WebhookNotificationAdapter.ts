import {
  INotificationAdapter,
  NotificationPayload,
  NotificationResult
} from './INotificationAdapter';

/**
 * Webhook configuration
 */
export interface WebhookConfig {
  url: string;
  method?: 'POST' | 'PUT';
  headers?: Record<string, string>;
  timeout?: number;
  retries?: number;
}

/**
 * Webhook notification adapter - sends notifications to HTTP endpoints
 */
export class WebhookNotificationAdapter implements INotificationAdapter {
  readonly type = 'webhook';
  readonly name = 'Webhook Notifications';

  private config: WebhookConfig | null = null;

  async initialize(config: Record<string, any>): Promise<void> {
    if (!config.url) {
      throw new Error('Webhook URL is required');
    }

    this.config = {
      url: config.url,
      method: config.method || 'POST',
      headers: config.headers || { 'Content-Type': 'application/json' },
      timeout: config.timeout || 10000,
      retries: config.retries || 3
    };
  }

  async send(payload: NotificationPayload): Promise<NotificationResult> {
    if (!this.config) {
      return {
        success: false,
        error: 'Webhook adapter not initialized'
      };
    }

    const webhookPayload = {
      event: payload.event,
      title: payload.title,
      message: payload.message,
      severity: payload.severity || 'info',
      data: payload.data,
      timestamp: payload.timestamp.toISOString()
    };

    let lastError: Error | null = null;
    const maxRetries = this.config.retries || 1;

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), this.config.timeout);

        const response = await fetch(this.config.url, {
          method: this.config.method,
          headers: this.config.headers,
          body: JSON.stringify(webhookPayload),
          signal: controller.signal
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
          throw new Error(`Webhook returned ${response.status}: ${response.statusText}`);
        }

        return {
          success: true,
          messageId: response.headers.get('X-Message-ID') || `webhook-${Date.now()}`,
          deliveredAt: new Date()
        };
      } catch (error: any) {
        lastError = error;
        if (attempt < maxRetries - 1) {
          // Exponential backoff
          await new Promise(resolve => setTimeout(resolve, Math.pow(2, attempt) * 1000));
        }
      }
    }

    return {
      success: false,
      error: lastError?.message || 'Unknown error'
    };
  }

  async test(): Promise<boolean> {
    if (!this.config) {
      return false;
    }

    try {
      const result = await this.send({
        event: 'agent.run.started' as any,
        title: 'Test Notification',
        message: 'This is a test notification from the webhook adapter',
        severity: 'info',
        timestamp: new Date()
      });
      return result.success;
    } catch {
      return false;
    }
  }

  async isHealthy(): Promise<boolean> {
    return this.config !== null;
  }

  async dispose(): Promise<void> {
    this.config = null;
  }
}
