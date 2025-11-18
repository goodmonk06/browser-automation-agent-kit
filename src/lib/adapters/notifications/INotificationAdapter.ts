/**
 * Notification event types that can trigger notifications
 */
export enum NotificationEvent {
  AGENT_RUN_STARTED = 'agent.run.started',
  AGENT_RUN_COMPLETED = 'agent.run.completed',
  AGENT_RUN_FAILED = 'agent.run.failed',
  SCHEDULE_TRIGGERED = 'schedule.triggered',
  SCHEDULE_FAILED = 'schedule.failed',
  SYSTEM_ERROR = 'system.error'
}

/**
 * Notification payload sent to adapters
 */
export interface NotificationPayload {
  event: NotificationEvent;
  title: string;
  message: string;
  data?: Record<string, any>;
  severity?: 'info' | 'warning' | 'error' | 'critical';
  timestamp: Date;
}

/**
 * Notification delivery result
 */
export interface NotificationResult {
  success: boolean;
  messageId?: string;
  error?: string;
  deliveredAt?: Date;
}

/**
 * Base interface for all notification adapters
 * Adapters implement specific notification channels (email, Slack, webhooks, etc.)
 */
export interface INotificationAdapter {
  /**
   * Unique identifier for this adapter type (e.g., 'email', 'slack', 'webhook')
   */
  readonly type: string;

  /**
   * Human-readable name for this adapter
   */
  readonly name: string;

  /**
   * Initialize the adapter with configuration
   * @param config Adapter-specific configuration
   */
  initialize(config: Record<string, any>): Promise<void>;

  /**
   * Send a notification through this adapter
   * @param payload Notification payload
   */
  send(payload: NotificationPayload): Promise<NotificationResult>;

  /**
   * Test the adapter configuration
   */
  test(): Promise<boolean>;

  /**
   * Check if the adapter is healthy and ready to send notifications
   */
  isHealthy(): Promise<boolean>;

  /**
   * Cleanup resources when adapter is no longer needed
   */
  dispose(): Promise<void>;
}
