import winston from 'winston';
import path from 'path';

/**
 * Create a logger instance
 */
export function createLogger(label?: string): winston.Logger {
  const logFormat = winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.errors({ stack: true }),
    winston.format.splat(),
    winston.format.json()
  );

  const consoleFormat = winston.format.combine(
    winston.format.colorize(),
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.printf(({ timestamp, level, message, label: msgLabel, ...meta }) => {
      const labelStr = msgLabel || label || '';
      const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
      return `${timestamp} [${labelStr}] ${level}: ${message}${metaStr}`;
    })
  );

  return winston.createLogger({
    level: process.env.LOG_LEVEL || 'info',
    format: logFormat,
    defaultMeta: label ? { label } : {},
    transports: [
      new winston.transports.Console({
        format: consoleFormat
      }),
      new winston.transports.File({
        filename: path.join(process.cwd(), 'logs', 'error.log'),
        level: 'error'
      }),
      new winston.transports.File({
        filename: path.join(process.cwd(), 'logs', 'combined.log')
      })
    ]
  });
}

/**
 * Default logger instance
 */
export const logger = createLogger('AgentKit');

/**
 * In-memory logger for capturing agent run logs
 */
export class MemoryLogger {
  private logs: string[] = [];

  log(message: string, level: 'info' | 'warn' | 'error' = 'info'): void {
    const timestamp = new Date().toISOString();
    const logEntry = `[${timestamp}] [${level.toUpperCase()}] ${message}`;
    this.logs.push(logEntry);

    // Also log to console/file
    logger.log(level, message);
  }

  getLogs(): string[] {
    return [...this.logs];
  }

  getLogsAsString(): string {
    return this.logs.join('\n');
  }

  clear(): void {
    this.logs = [];
  }
}
