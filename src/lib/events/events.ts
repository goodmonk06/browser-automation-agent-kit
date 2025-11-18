/**
 * Standard event types emitted by the system
 */
export enum SystemEvents {
  // Agent lifecycle events
  AGENT_RUN_STARTED = 'agent.run.started',
  AGENT_RUN_COMPLETED = 'agent.run.completed',
  AGENT_RUN_FAILED = 'agent.run.failed',
  AGENT_RUN_CANCELLED = 'agent.run.cancelled',

  // Schedule events
  SCHEDULE_CREATED = 'schedule.created',
  SCHEDULE_UPDATED = 'schedule.updated',
  SCHEDULE_DELETED = 'schedule.deleted',
  SCHEDULE_TRIGGERED = 'schedule.triggered',
  SCHEDULE_ENABLED = 'schedule.enabled',
  SCHEDULE_DISABLED = 'schedule.disabled',

  // Template events
  TEMPLATE_CREATED = 'template.created',
  TEMPLATE_UPDATED = 'template.updated',
  TEMPLATE_DELETED = 'template.deleted',
  TEMPLATE_USED = 'template.used',

  // Notification events
  NOTIFICATION_SENT = 'notification.sent',
  NOTIFICATION_FAILED = 'notification.failed',

  // Metrics events
  METRIC_RECORDED = 'metric.recorded',

  // System events
  SYSTEM_STARTED = 'system.started',
  SYSTEM_STOPPED = 'system.stopped',
  SYSTEM_ERROR = 'system.error',

  // Storage events
  STORAGE_ERROR = 'storage.error',
  STORAGE_CLEANUP = 'storage.cleanup'
}

/**
 * Event payload interfaces
 */

export interface AgentRunStartedPayload {
  runId: string;
  agentName: string;
  args: any;
}

export interface AgentRunCompletedPayload {
  runId: string;
  agentName: string;
  success: boolean;
  duration: number;
}

export interface AgentRunFailedPayload {
  runId: string;
  agentName: string;
  error: string;
  duration: number;
}

export interface ScheduleTriggeredPayload {
  scheduleId: string;
  scheduleName: string;
  agentName: string;
  runId?: string;
}

export interface NotificationSentPayload {
  notificationType: string;
  event: string;
  success: boolean;
  error?: string;
}

export interface MetricRecordedPayload {
  metricName: string;
  metricType: string;
  value: number;
  labels?: Record<string, string>;
}

export interface SystemErrorPayload {
  component: string;
  error: string;
  details?: any;
}
