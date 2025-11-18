import {
  IMetricsAdapter,
  MetricData,
  MetricResult,
  MetricType
} from './IMetricsAdapter';

/**
 * Datadog configuration
 */
export interface DatadogConfig {
  apiKey: string;
  appKey?: string;
  site?: string;
  prefix?: string;
  tags?: string[];
  flushInterval?: number;
}

/**
 * Datadog metrics adapter - sends metrics to Datadog
 * Note: Requires dd-trace or hot-shots package to be installed
 */
export class DatadogMetricsAdapter implements IMetricsAdapter {
  readonly type = 'datadog';
  readonly name = 'Datadog Metrics';

  private config: DatadogConfig | null = null;
  private metricsBuffer: MetricData[] = [];
  private flushTimer: NodeJS.Timeout | null = null;

  async initialize(config: Record<string, any>): Promise<void> {
    if (!config.apiKey) {
      throw new Error('Datadog API key is required');
    }

    this.config = {
      apiKey: config.apiKey,
      appKey: config.appKey,
      site: config.site || 'datadoghq.com',
      prefix: config.prefix || 'browser_automation.',
      tags: config.tags || [],
      flushInterval: config.flushInterval || 10000
    };

    // Start periodic flush
    this.flushTimer = setInterval(() => {
      this.flush().catch(err =>
        console.error('[DatadogAdapter] Flush error:', err)
      );
    }, this.config.flushInterval);

    console.warn(
      '[DatadogAdapter] Datadog metrics not yet implemented - install hot-shots or dd-trace package'
    );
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
    if (!this.config) {
      return {
        success: false,
        error: 'Datadog adapter not initialized'
      };
    }

    try {
      // Add to buffer
      this.metricsBuffer.push(metric);

      console.log(
        `[DatadogAdapter] Buffered ${metric.type}: ${this.config.prefix}${metric.name} = ${metric.value}`,
        metric.labels
      );

      return { success: true };
    } catch (error: any) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  async flush(): Promise<void> {
    if (this.metricsBuffer.length === 0) {
      return;
    }

    // Stub implementation - in production would send to Datadog API
    console.log(
      `[DatadogAdapter] Would flush ${this.metricsBuffer.length} metrics to Datadog`
    );

    // In production, would do something like:
    // const series = this.metricsBuffer.map(m => ({
    //   metric: this.config.prefix + m.name,
    //   points: [[Math.floor(m.timestamp.getTime() / 1000), m.value]],
    //   type: this.mapMetricType(m.type),
    //   tags: this.convertLabelsToTags(m.labels)
    // }));
    //
    // await fetch(`https://api.${this.config.site}/api/v1/series`, {
    //   method: 'POST',
    //   headers: {
    //     'DD-API-KEY': this.config.apiKey,
    //     'Content-Type': 'application/json'
    //   },
    //   body: JSON.stringify({ series })
    // });

    this.metricsBuffer = [];
  }

  async isHealthy(): Promise<boolean> {
    return this.config !== null;
  }

  async dispose(): Promise<void> {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }

    await this.flush();
    this.config = null;
    this.metricsBuffer = [];
  }

  private convertLabelsToTags(labels?: Record<string, string>): string[] {
    if (!labels) return this.config?.tags || [];

    const labelTags = Object.entries(labels).map(([k, v]) => `${k}:${v}`);
    return [...(this.config?.tags || []), ...labelTags];
  }

  private mapMetricType(type: MetricType): string {
    switch (type) {
      case MetricType.COUNTER:
        return 'count';
      case MetricType.GAUGE:
        return 'gauge';
      case MetricType.HISTOGRAM:
        return 'histogram';
      default:
        return 'gauge';
    }
  }
}
