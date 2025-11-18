import {
  INotificationAdapter,
  NotificationPayload,
  NotificationResult
} from './INotificationAdapter';

/**
 * Slack configuration
 */
export interface SlackConfig {
  webhookUrl: string;
  channel?: string;
  username?: string;
  iconEmoji?: string;
  timeout?: number;
}

/**
 * Slack notification adapter - sends notifications to Slack via webhooks
 */
export class SlackNotificationAdapter implements INotificationAdapter {
  readonly type = 'slack';
  readonly name = 'Slack Notifications';

  private config: SlackConfig | null = null;

  async initialize(config: Record<string, any>): Promise<void> {
    if (!config.webhookUrl) {
      throw new Error('Slack webhook URL is required');
    }

    this.config = {
      webhookUrl: config.webhookUrl,
      channel: config.channel,
      username: config.username || 'Browser Automation Agent',
      iconEmoji: config.iconEmoji || ':robot_face:',
      timeout: config.timeout || 10000
    };
  }

  async send(payload: NotificationPayload): Promise<NotificationResult> {
    if (!this.config) {
      return {
        success: false,
        error: 'Slack adapter not initialized'
      };
    }

    const slackMessage = this.buildSlackMessage(payload);

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.config.timeout);

      const response = await fetch(this.config.webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(slackMessage),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const text = await response.text();
        throw new Error(`Slack API returned ${response.status}: ${text}`);
      }

      return {
        success: true,
        messageId: `slack-${Date.now()}`,
        deliveredAt: new Date()
      };
    } catch (error: any) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  async test(): Promise<boolean> {
    if (!this.config) {
      return false;
    }

    try {
      const result = await this.send({
        event: 'agent.run.started' as any,
        title: 'Test Notification',
        message: 'This is a test notification from the Slack adapter',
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

  private buildSlackMessage(payload: NotificationPayload): any {
    const severityEmojis: Record<string, string> = {
      info: ':information_source:',
      warning: ':warning:',
      error: ':x:',
      critical: ':rotating_light:'
    };

    const severityColors: Record<string, string> = {
      info: '#2563eb',
      warning: '#f59e0b',
      error: '#dc2626',
      critical: '#991b1b'
    };

    const emoji = severityEmojis[payload.severity || 'info'];
    const color = severityColors[payload.severity || 'info'];

    const message: any = {
      username: this.config?.username,
      icon_emoji: this.config?.iconEmoji,
      attachments: [
        {
          color: color,
          fallback: `${payload.title}: ${payload.message}`,
          title: `${emoji} ${payload.title}`,
          text: payload.message,
          fields: [
            {
              title: 'Event',
              value: payload.event,
              short: true
            },
            {
              title: 'Severity',
              value: payload.severity || 'info',
              short: true
            },
            {
              title: 'Time',
              value: payload.timestamp.toISOString(),
              short: false
            }
          ],
          footer: 'Browser Automation Agent Kit',
          ts: Math.floor(payload.timestamp.getTime() / 1000)
        }
      ]
    };

    if (this.config?.channel) {
      message.channel = this.config.channel;
    }

    if (payload.data && Object.keys(payload.data).length > 0) {
      message.attachments[0].fields.push({
        title: 'Additional Data',
        value: `\`\`\`${JSON.stringify(payload.data, null, 2)}\`\`\``,
        short: false
      });
    }

    return message;
  }
}
