import {
  INotificationAdapter,
  NotificationPayload,
  NotificationResult
} from './INotificationAdapter';

/**
 * Console notification adapter - outputs notifications to console
 * Useful for development and debugging
 */
export class ConsoleNotificationAdapter implements INotificationAdapter {
  readonly type = 'console';
  readonly name = 'Console Notifications';

  private enabled = true;
  private useColors = true;

  async initialize(config: Record<string, any>): Promise<void> {
    this.enabled = config.enabled !== false;
    this.useColors = config.useColors !== false;
  }

  async send(payload: NotificationPayload): Promise<NotificationResult> {
    if (!this.enabled) {
      return {
        success: false,
        error: 'Console adapter is disabled'
      };
    }

    try {
      const timestamp = payload.timestamp.toISOString();
      const header = this.formatHeader(payload.severity || 'info', payload.event);

      console.log('\n' + '='.repeat(80));
      console.log(header);
      console.log('='.repeat(80));
      console.log(`Time: ${timestamp}`);
      console.log(`Title: ${payload.title}`);
      console.log(`Message: ${payload.message}`);

      if (payload.data && Object.keys(payload.data).length > 0) {
        console.log('\nData:');
        console.log(JSON.stringify(payload.data, null, 2));
      }

      console.log('='.repeat(80) + '\n');

      return {
        success: true,
        messageId: `console-${Date.now()}`,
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
    try {
      await this.send({
        event: 'agent.run.started' as any,
        title: 'Test Notification',
        message: 'This is a test notification from the console adapter',
        severity: 'info',
        timestamp: new Date()
      });
      return true;
    } catch {
      return false;
    }
  }

  async isHealthy(): Promise<boolean> {
    return this.enabled;
  }

  async dispose(): Promise<void> {
    // No cleanup needed for console adapter
  }

  private formatHeader(severity: string, event: string): string {
    const text = `[${severity.toUpperCase()}] ${event}`;

    if (!this.useColors) {
      return text;
    }

    // ANSI color codes
    const colors: Record<string, string> = {
      info: '\x1b[34m',      // Blue
      warning: '\x1b[33m',   // Yellow
      error: '\x1b[31m',     // Red
      critical: '\x1b[41m\x1b[37m'  // Red background, white text
    };
    const reset = '\x1b[0m';

    const color = colors[severity] || '';
    return `${color}${text}${reset}`;
  }
}
