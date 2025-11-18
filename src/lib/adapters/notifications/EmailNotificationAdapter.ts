import {
  INotificationAdapter,
  NotificationPayload,
  NotificationResult
} from './INotificationAdapter';

/**
 * Email configuration
 */
export interface EmailConfig {
  host: string;
  port: number;
  secure?: boolean;
  auth?: {
    user: string;
    pass: string;
  };
  from: string;
  to: string | string[];
  cc?: string | string[];
  bcc?: string | string[];
}

/**
 * Email notification adapter - sends notifications via email
 * Note: Requires nodemailer package to be installed
 */
export class EmailNotificationAdapter implements INotificationAdapter {
  readonly type = 'email';
  readonly name = 'Email Notifications';

  private config: EmailConfig | null = null;
  private transporter: any = null;

  async initialize(config: Record<string, any>): Promise<void> {
    if (!config.host || !config.port || !config.from || !config.to) {
      throw new Error('Email adapter requires: host, port, from, and to');
    }

    this.config = {
      host: config.host,
      port: config.port,
      secure: config.secure !== false,
      auth: config.auth,
      from: config.from,
      to: config.to,
      cc: config.cc,
      bcc: config.bcc
    };

    // Initialize nodemailer transport (stub for now)
    // In production, you would do:
    // const nodemailer = require('nodemailer');
    // this.transporter = nodemailer.createTransport({ ... });
  }

  async send(payload: NotificationPayload): Promise<NotificationResult> {
    if (!this.config) {
      return {
        success: false,
        error: 'Email adapter not initialized'
      };
    }

    // Stub implementation - in production would use nodemailer
    console.warn('[EmailAdapter] Email sending not yet implemented - nodemailer required');
    console.log('[EmailAdapter] Would send email:', {
      from: this.config.from,
      to: this.config.to,
      subject: `[${payload.severity?.toUpperCase() || 'INFO'}] ${payload.title}`,
      text: this.formatTextEmail(payload),
      html: this.formatHtmlEmail(payload)
    });

    return {
      success: false,
      error: 'Email adapter is a stub implementation - install nodemailer to enable'
    };
  }

  async test(): Promise<boolean> {
    if (!this.config) {
      return false;
    }

    try {
      await this.send({
        event: 'agent.run.started' as any,
        title: 'Test Email',
        message: 'This is a test notification from the email adapter',
        severity: 'info',
        timestamp: new Date()
      });
      return true;
    } catch {
      return false;
    }
  }

  async isHealthy(): Promise<boolean> {
    return this.config !== null;
  }

  async dispose(): Promise<void> {
    this.config = null;
    this.transporter = null;
  }

  private formatTextEmail(payload: NotificationPayload): string {
    let text = `${payload.title}\n\n`;
    text += `${payload.message}\n\n`;
    text += `Event: ${payload.event}\n`;
    text += `Severity: ${payload.severity || 'info'}\n`;
    text += `Time: ${payload.timestamp.toISOString()}\n`;

    if (payload.data && Object.keys(payload.data).length > 0) {
      text += `\nData:\n${JSON.stringify(payload.data, null, 2)}`;
    }

    return text;
  }

  private formatHtmlEmail(payload: NotificationPayload): string {
    const severityColors: Record<string, string> = {
      info: '#2563eb',
      warning: '#f59e0b',
      error: '#dc2626',
      critical: '#991b1b'
    };

    const color = severityColors[payload.severity || 'info'];

    return `
      <html>
        <body style="font-family: Arial, sans-serif; line-height: 1.6;">
          <div style="border-left: 4px solid ${color}; padding-left: 20px; margin: 20px 0;">
            <h2 style="color: ${color}; margin-top: 0;">${payload.title}</h2>
            <p>${payload.message}</p>
            <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;">
            <p style="color: #6b7280; font-size: 14px;">
              <strong>Event:</strong> ${payload.event}<br>
              <strong>Severity:</strong> ${payload.severity || 'info'}<br>
              <strong>Time:</strong> ${payload.timestamp.toISOString()}
            </p>
            ${payload.data ? `
              <details>
                <summary style="cursor: pointer; color: #6b7280;">Additional Data</summary>
                <pre style="background: #f3f4f6; padding: 10px; border-radius: 4px; overflow-x: auto;">
${JSON.stringify(payload.data, null, 2)}
                </pre>
              </details>
            ` : ''}
          </div>
        </body>
      </html>
    `;
  }
}
