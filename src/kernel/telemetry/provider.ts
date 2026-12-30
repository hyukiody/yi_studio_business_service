import {
  ITelemetryProvider,
  ITelemetryEvent,
  IUserInteractionTelemetry,
} from './interfaces';

const MAX_QUEUE_SIZE = 200;

function isInteractionEvent(
  event: ITelemetryEvent
): event is IUserInteractionTelemetry {
  return 'eventType' in event && 'componentId' in event;
}

function generateSecureSessionId(): string {
  const randomPart =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID().replace(/-/g, '')
      : `${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
  return `session_${randomPart}`;
}

/**
 * SSR-safe telemetry provider wired to `POST /api/v1/telemetry`.
 * Never starts background timers during Node.js SSR / static builds.
 */
export class DefaultTelemetryProvider implements ITelemetryProvider {
  private queue: ITelemetryEvent[] = [];
  private readonly sessionId: string;
  private readonly flushIntervalMs: number;
  private timerId: ReturnType<typeof setInterval> | null = null;
  private readonly endpointOverride?: string;

  constructor(options?: { flushIntervalMs?: number; endpoint?: string; autoStart?: boolean }) {
    this.sessionId = generateSecureSessionId();
    this.flushIntervalMs = options?.flushIntervalMs ?? 5000;
    this.endpointOverride = options?.endpoint;

    if ((options?.autoStart ?? true) && typeof window !== 'undefined') {
      this.startAutoFlush();
    }
  }

  private resolveEndpoint(): string | null {
    if (this.endpointOverride) {
      return this.endpointOverride;
    }
    const configuredBase = (process.env.NEXT_PUBLIC_API_BASE_URL ?? '')
      .trim()
      .replace(/\/+$/, '');
    if (configuredBase) {
      return `${configuredBase}/api/v1/telemetry`;
    }
    if (process.env.NEXT_PUBLIC_STATIC_EXPORT === 'true') {
      return null;
    }
    if (typeof window !== 'undefined') {
      const basePath = (process.env.NEXT_PUBLIC_BASE_PATH ?? '')
        .trim()
        .replace(/\/+$/, '');
      return `${basePath}/api/v1/telemetry`;
    }
    return null;
  }

  async recordEvent(event: ITelemetryEvent): Promise<void> {
    if (this.queue.length >= MAX_QUEUE_SIZE) {
      this.queue.shift();
    }
    this.queue.push({
      ...event,
      sessionId: event.sessionId || this.sessionId,
      timestamp: event.timestamp || Date.now(),
    });
  }

  async recordInteraction(interaction: IUserInteractionTelemetry): Promise<void> {
    await this.recordEvent({
      ...interaction,
      sessionId: this.sessionId,
      timestamp: Date.now(),
    });
  }

  getQueuedCount(): number {
    return this.queue.length;
  }

  hasActiveTimer(): boolean {
    return this.timerId !== null;
  }

  stopAutoFlush(): void {
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  async flush(): Promise<void> {
    if (this.queue.length === 0) {
      return;
    }

    const endpoint = this.resolveEndpoint();
    if (!endpoint) {
      // Pure SSR context with no external telemetry sink configured
      this.queue = [];
      return;
    }

    const batch = this.queue.splice(0, this.queue.length);
    const failed: ITelemetryEvent[] = [];

    for (const event of batch) {
      const payload = isInteractionEvent(event)
        ? {
            eventName: event.eventName,
            eventType: event.eventType,
            componentId: event.componentId,
            sessionId: event.sessionId,
            metadata: event.metadata ?? {},
          }
        : {
            eventName: event.eventName,
            eventType: 'navigation' as const,
            componentId: 'system_root',
            sessionId: event.sessionId,
            metadata: {},
          };

      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          keepalive: true,
        });
        if (!response.ok && response.status >= 500) {
          failed.push(event);
        }
      } catch {
        failed.push(event);
      }
    }

    if (failed.length > 0) {
      const available = Math.max(0, MAX_QUEUE_SIZE - this.queue.length);
      this.queue.unshift(...failed.slice(0, available));
    }
  }

  private startAutoFlush(): void {
    if (this.timerId !== null) {
      return;
    }
    this.timerId = setInterval(() => {
      void this.flush();
    }, this.flushIntervalMs);
  }
}

export const telemetryProvider = new DefaultTelemetryProvider();
