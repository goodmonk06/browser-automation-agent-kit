import { describe, it, expect, beforeEach } from 'vitest';
import { EventEmitter } from '../events/EventEmitter';
import { SystemEvents } from '../events/events';

describe('EventEmitter', () => {
  let emitter: EventEmitter;

  beforeEach(() => {
    emitter = new EventEmitter();
  });

  it('should emit and receive events', async () => {
    let received = false;

    emitter.on('test.event', () => {
      received = true;
    });

    await emitter.emit('test.event', { data: 'test' });
    expect(received).toBe(true);
  });

  it('should pass event payload to handler', async () => {
    let receivedPayload: any = null;

    emitter.on('test.event', (event) => {
      receivedPayload = event.payload;
    });

    await emitter.emit('test.event', { message: 'hello' });
    expect(receivedPayload).toEqual({ message: 'hello' });
  });

  it('should pass event metadata to handler', async () => {
    let receivedMetadata: any = null;

    emitter.on('test.event', (event) => {
      receivedMetadata = event.metadata;
    });

    await emitter.emit('test.event', {}, { source: 'test' });
    expect(receivedMetadata).toEqual({ source: 'test' });
  });

  it('should support multiple handlers for same event', async () => {
    let count = 0;

    emitter.on('test.event', () => { count++; });
    emitter.on('test.event', () => { count++; });
    emitter.on('test.event', () => { count++; });

    await emitter.emit('test.event', {});
    expect(count).toBe(3);
  });

  it('should support wildcard event listener', async () => {
    let received = 0;

    emitter.on('*', () => { received++; });

    await emitter.emit('event.one', {});
    await emitter.emit('event.two', {});
    await emitter.emit('event.three', {});

    expect(received).toBe(3);
  });

  it('should unsubscribe handlers', async () => {
    let count = 0;

    const unsubscribe = emitter.on('test.event', () => { count++; });

    await emitter.emit('test.event', {});
    expect(count).toBe(1);

    unsubscribe();

    await emitter.emit('test.event', {});
    expect(count).toBe(1); // Still 1, not 2
  });

  it('should support once() for one-time handlers', async () => {
    let count = 0;

    emitter.once('test.event', () => { count++; });

    await emitter.emit('test.event', {});
    await emitter.emit('test.event', {});
    await emitter.emit('test.event', {});

    expect(count).toBe(1); // Only called once
  });

  it('should count listeners', () => {
    emitter.on('test.event', () => {});
    emitter.on('test.event', () => {});

    expect(emitter.listenerCount('test.event')).toBe(2);
  });

  it('should remove all listeners for an event', async () => {
    let count = 0;

    emitter.on('test.event', () => { count++; });
    emitter.on('test.event', () => { count++; });

    await emitter.emit('test.event', {});
    expect(count).toBe(2);

    emitter.removeAllListeners('test.event');

    await emitter.emit('test.event', {});
    expect(count).toBe(2); // No change
  });

  it('should remove all listeners when no event specified', async () => {
    let count1 = 0;
    let count2 = 0;

    emitter.on('event.one', () => { count1++; });
    emitter.on('event.two', () => { count2++; });

    await emitter.emit('event.one', {});
    await emitter.emit('event.two', {});
    expect(count1).toBe(1);
    expect(count2).toBe(1);

    emitter.removeAllListeners();

    await emitter.emit('event.one', {});
    await emitter.emit('event.two', {});
    expect(count1).toBe(1);
    expect(count2).toBe(1);
  });

  it('should store event history', async () => {
    await emitter.emit('event.one', { data: 1 });
    await emitter.emit('event.two', { data: 2 });

    const history = emitter.getHistory();
    expect(history.length).toBe(2);
    expect(history[0].type).toBe('event.one');
    expect(history[1].type).toBe('event.two');
  });

  it('should filter history by event type', async () => {
    await emitter.emit('event.one', { data: 1 });
    await emitter.emit('event.two', { data: 2 });
    await emitter.emit('event.one', { data: 3 });

    const history = emitter.getHistory('event.one');
    expect(history.length).toBe(2);
    expect(history.every(e => e.type === 'event.one')).toBe(true);
  });

  it('should limit history results', async () => {
    for (let i = 0; i < 10; i++) {
      await emitter.emit('test.event', { count: i });
    }

    const history = emitter.getHistory('test.event', 5);
    expect(history.length).toBe(5);
  });

  it('should respect max history size', async () => {
    emitter.setMaxHistorySize(5);

    for (let i = 0; i < 10; i++) {
      await emitter.emit('test.event', { count: i });
    }

    const history = emitter.getHistory();
    expect(history.length).toBe(5);
  });

  it('should clear history', async () => {
    await emitter.emit('test.event', {});
    expect(emitter.getHistory().length).toBe(1);

    emitter.clearHistory();
    expect(emitter.getHistory().length).toBe(0);
  });

  it('should handle async handlers', async () => {
    let value = 0;

    emitter.on('test.event', async () => {
      await new Promise(resolve => setTimeout(resolve, 10));
      value = 42;
    });

    await emitter.emit('test.event', {});
    expect(value).toBe(42);
  });

  it('should handle errors in handlers gracefully', async () => {
    let executed = false;

    emitter.on('test.event', () => {
      throw new Error('Handler error');
    });

    emitter.on('test.event', () => {
      executed = true;
    });

    // Should not throw despite error in first handler
    await expect(emitter.emit('test.event', {})).resolves.not.toThrow();

    // Second handler should still execute
    expect(executed).toBe(true);
  });

  it('should include event ID and timestamp', async () => {
    let event: any = null;

    emitter.on('test.event', (e) => {
      event = e;
    });

    await emitter.emit('test.event', {});

    expect(event.id).toBeDefined();
    expect(event.timestamp).toBeInstanceOf(Date);
  });
});

describe('System Events', () => {
  it('should have expected event types', () => {
    expect(SystemEvents.AGENT_RUN_STARTED).toBeDefined();
    expect(SystemEvents.AGENT_RUN_COMPLETED).toBeDefined();
    expect(SystemEvents.AGENT_RUN_FAILED).toBeDefined();
    expect(SystemEvents.SCHEDULE_TRIGGERED).toBeDefined();
    expect(SystemEvents.SYSTEM_ERROR).toBeDefined();
  });
});
