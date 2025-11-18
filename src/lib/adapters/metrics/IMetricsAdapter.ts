/**
 * Metric types supported by the system
 */
export enum MetricType {
  COUNTER = 'counter',
  GAUGE = 'gauge',
  HISTOGRAM = 'histogram',
  SUMMARY = 'summary'
}

/**
 * Metric data point
 */
export interface MetricData {
  name: string;
  type: MetricType;
  value: number;
  labels?: Record<string, string>;
  timestamp?: Date;
  unit?: string;
}

/**
 * Metric recording result
 */
export interface MetricResult {
  success: boolean;
  error?: string;
}

/**
 * Base interface for all metrics adapters
 * Adapters implement specific metrics backends (Prometheus, Datadog, etc.)
 */
export interface IMetricsAdapter {
  /**
   * Unique identifier for this adapter type (e.g., 'prometheus', 'datadog')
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
   * Record a counter metric (monotonically increasing value)
   * @param name Metric name
   * @param value Value to add (defaults to 1)
   * @param labels Optional labels/tags
   */
  incrementCounter(name: string, value?: number, labels?: Record<string, string>): Promise<MetricResult>;

  /**
   * Set a gauge metric (arbitrary value that can go up or down)
   * @param name Metric name
   * @param value Current value
   * @param labels Optional labels/tags
   */
  setGauge(name: string, value: number, labels?: Record<string, string>): Promise<MetricResult>;

  /**
   * Record a histogram/timing metric
   * @param name Metric name
   * @param value Duration or value to record
   * @param labels Optional labels/tags
   */
  recordHistogram(name: string, value: number, labels?: Record<string, string>): Promise<MetricResult>;

  /**
   * Record a generic metric
   * @param metric Metric data
   */
  recordMetric(metric: MetricData): Promise<MetricResult>;

  /**
   * Flush any buffered metrics
   */
  flush(): Promise<void>;

  /**
   * Check if the adapter is healthy and ready to record metrics
   */
  isHealthy(): Promise<boolean>;

  /**
   * Cleanup resources when adapter is no longer needed
   */
  dispose(): Promise<void>;
}
