import { DomainEvent } from '../../core/types';
import { v4 as uuidv4 } from 'uuid';

/**
 * Event handler function type
 */
export type EventHandler<T = any> = (event: DomainEvent & { payload: T }) => void | Promise<void>;

/**
 * Event subscription
 */
export interface EventSubscription {
  id: string;
  eventType: string;
  handler: EventHandler;
  once: boolean;
}

/**
 * Simple event emitter for domain events
 */
export class EventEmitter {
  private subscriptions: Map<string, EventSubscription[]> = new Map();
  private eventHistory: DomainEvent[] = [];
  private maxHistorySize = 1000;

  /**
   * Subscribe to an event type
   * @param eventType Event type to listen for
   * @param handler Event handler function
   * @returns Unsubscribe function
   */
  on(eventType: string, handler: EventHandler): () => void {
    const subscription: EventSubscription = {
      id: uuidv4(),
      eventType,
      handler,
      once: false
    };

    if (!this.subscriptions.has(eventType)) {
      this.subscriptions.set(eventType, []);
    }

    this.subscriptions.get(eventType)!.push(subscription);

    // Return unsubscribe function
    return () => this.off(subscription.id);
  }

  /**
   * Subscribe to an event type once (auto-unsubscribe after first event)
   * @param eventType Event type to listen for
   * @param handler Event handler function
   * @returns Unsubscribe function
   */
  once(eventType: string, handler: EventHandler): () => void {
    const subscription: EventSubscription = {
      id: uuidv4(),
      eventType,
      handler,
      once: true
    };

    if (!this.subscriptions.has(eventType)) {
      this.subscriptions.set(eventType, []);
    }

    this.subscriptions.get(eventType)!.push(subscription);

    // Return unsubscribe function
    return () => this.off(subscription.id);
  }

  /**
   * Unsubscribe from events
   * @param subscriptionId Subscription ID
   */
  off(subscriptionId: string): void {
    for (const [eventType, subs] of this.subscriptions.entries()) {
      const index = subs.findIndex(s => s.id === subscriptionId);
      if (index !== -1) {
        subs.splice(index, 1);
        if (subs.length === 0) {
          this.subscriptions.delete(eventType);
        }
        break;
      }
    }
  }

  /**
   * Emit an event
   * @param eventType Event type
   * @param payload Event payload
   * @param metadata Optional metadata
   */
  async emit(eventType: string, payload: any, metadata?: Record<string, any>): Promise<void> {
    const event: DomainEvent = {
      id: uuidv4(),
      type: eventType,
      payload,
      timestamp: new Date(),
      metadata
    };

    // Add to history
    this.eventHistory.push(event);
    if (this.eventHistory.length > this.maxHistorySize) {
      this.eventHistory.shift();
    }

    // Get handlers for this event type
    const subscriptions = this.subscriptions.get(eventType) || [];
    const wildcardSubscriptions = this.subscriptions.get('*') || [];
    const allSubscriptions = [...subscriptions, ...wildcardSubscriptions];

    // Execute handlers
    const promises = allSubscriptions.map(async sub => {
      try {
        await sub.handler(event);

        // Remove one-time subscriptions
        if (sub.once) {
          this.off(sub.id);
        }
      } catch (error) {
        console.error(`Error in event handler for ${eventType}:`, error);
      }
    });

    await Promise.all(promises);
  }

  /**
   * Remove all subscriptions for an event type
   * @param eventType Event type (optional, removes all if not specified)
   */
  removeAllListeners(eventType?: string): void {
    if (eventType) {
      this.subscriptions.delete(eventType);
    } else {
      this.subscriptions.clear();
    }
  }

  /**
   * Get number of listeners for an event type
   * @param eventType Event type
   */
  listenerCount(eventType: string): number {
    return this.subscriptions.get(eventType)?.length || 0;
  }

  /**
   * Get event history
   * @param eventType Optional event type filter
   * @param limit Optional limit
   */
  getHistory(eventType?: string, limit?: number): DomainEvent[] {
    let events = eventType
      ? this.eventHistory.filter(e => e.type === eventType)
      : this.eventHistory;

    if (limit) {
      events = events.slice(-limit);
    }

    return events;
  }

  /**
   * Clear event history
   */
  clearHistory(): void {
    this.eventHistory = [];
  }

  /**
   * Set maximum history size
   * @param size Maximum number of events to keep
   */
  setMaxHistorySize(size: number): void {
    this.maxHistorySize = size;
    while (this.eventHistory.length > size) {
      this.eventHistory.shift();
    }
  }
}

/**
 * Global event emitter instance
 */
export const globalEvents = new EventEmitter();
