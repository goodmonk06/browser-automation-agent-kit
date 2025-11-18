import {
  IMetricsAdapter,
  MetricData,
  MetricResult,
  MetricType
} from './IMetricsAdapter';

/**
 * Console metrics adapter - outputs metrics to console
 * Useful for development and debugging
 */
export class ConsoleMetricsAdapter implements IMetricsAdapter {
  readonly type = 'console';
  readonly name = 'Console Metrics';

  private enabled = true;
  private metricsBuffer: MetricData[] = [];
  private bufferSize = 100;

  async initialize(config: Record<string, any>): Promise<void> {
    this.enabled = config.enabled !== false;
    this.bufferSize = config.bufferSize || 100;
  }

  async incrementCounter(
    name: string,
    value: number = 1,
    labels?: Record<string, string>
  ): Promise<MetricResult> {
    return this.recordMetric({
      name,
      type: MetricType.COUNTER,
      value,
      labels,
      timestamp: new Date()
    });
  }

  async setGauge(
    name: string,
    value: number,
    labels?: Record<string, string>
  ): Promise<MetricResult> {
    return this.recordMetric({
      name,
      type: MetricType.GAUGE,
      value,
      labels,
      timestamp: new Date()
    });
  }

  async recordHistogram(
    name: string,
    value: number,
    labels?: Record<string, string>
  ): Promise<MetricResult> {
    return this.recordMetric({
      name,
      type: MetricType.HISTOGRAM,
      value,
      labels,
      timestamp: new Date()
    });
  }

  async recordMetric(metric: MetricData): Promise<MetricResult> {
    if (!this.enabled) {
      return {
        success: false,
        error: 'Console metrics adapter is disabled'
      };
    }

    try {
      const timestamp = (metric.timestamp || new Date()).toISOString();
      const labelsStr = metric.labels
        ? Object.entries(metric.labels)
            .map(([k, v]) => `${k}="${v}"`)
            .join(', ')
        : '';

      const metricStr = labelsStr
        ? `${metric.name}{${labelsStr}}`
        : metric.name;

      console.log(
        `[METRIC] ${timestamp} | ${metric.type.toUpperCase()} | ${metricStr} = ${metric.value}${
          metric.unit ? ` ${metric.unit}` : ''
        }`
      );

      // Add to buffer for potential analysis
      this.metricsBuffer.push(metric);
      if (this.metricsBuffer.length > this.bufferSize) {
        this.metricsBuffer.shift();
      }

      return { success: true };
    } catch (error: any) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  async flush(): Promise<void> {
    if (this.metricsBuffer.length > 0) {
      console.log(`\n[METRICS SUMMARY] Recorded ${this.metricsBuffer.length} metrics`);

      // Group by metric name
      const byName = this.metricsBuffer.reduce((acc, m) => {
        if (!acc[m.name]) acc[m.name] = [];
        acc[m.name].push(m);
        return acc;
      }, {} as Record<string, MetricData[]>);

      Object.entries(byName).forEach(([name, metrics]) => {
        const values = metrics.map(m => m.value);
        const avg = values.reduce((a, b) => a + b, 0) / values.length;
        const min = Math.min(...values);
        const max = Math.max(...values);

        console.log(
          `  ${name}: count=${metrics.length}, avg=${avg.toFixed(2)}, min=${min}, max=${max}`
        );
      });

      console.log('');
    }
  }

  async isHealthy(): Promise<boolean> {
    return this.enabled;
  }

  async dispose(): Promise<void> {
    await this.flush();
    this.metricsBuffer = [];
  }

  /**
   * Get recent metrics for analysis (useful in tests)
   */
  getRecentMetrics(name?: string, limit?: number): MetricData[] {
    let metrics = name
      ? this.metricsBuffer.filter(m => m.name === name)
      : this.metricsBuffer;

    if (limit) {
      metrics = metrics.slice(-limit);
    }

    return metrics;
  }
}
