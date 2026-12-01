import { StorefrontEventsClient } from '../../network/StorefrontEventsClient';
import { buildStorefrontEventRequest } from '../../utils/storefrontEventRequestBuilder';
import type { StorefrontEventErrorPayload } from './error';
import { parseTrackStorefrontEventInput } from './registry';
import type {
  StorefrontEventName,
  TrackStorefrontEventInput,
} from './registry';

export interface StorefrontEventsOptions {
  eventsPath: string;
  timeoutMs: number;
  maxRetries: number;
  retryBaseDelayMs: number;
}

export interface StorefrontEventTrackerDeps {
  emitError: (payload: StorefrontEventErrorPayload) => void;
  createEventId: () => string;
  options: StorefrontEventsOptions;
}

function readEventName(input: unknown): string {
  const name = (input as { name?: unknown } | null | undefined)?.name;
  return typeof name === 'string' ? name : '';
}

/**
 * One tracker per service instance. Sends what the widget already decided
 * to send: the visit and appearance rules live in the widget, not here.
 */
export class StorefrontEventTracker {
  private readonly client: StorefrontEventsClient;

  private disposed = false;

  constructor(private readonly deps: StorefrontEventTrackerDeps) {
    this.client = new StorefrontEventsClient({
      timeoutMs: deps.options.timeoutMs,
      maxRetries: deps.options.maxRetries,
      retryBaseDelayMs: deps.options.retryBaseDelayMs,
    });
  }

  /**
   * Validates and snapshots the event now, then sends it after the caller
   * returns. Never throws; failures surface only as `emitError`.
   *
   * @param input Argument of `trackStorefrontEvent`.
   */
  track(input: unknown): void {
    if (this.disposed) return;

    let event: TrackStorefrontEventInput | null = null;
    let eventName = '';
    try {
      eventName = readEventName(input);
      event = parseTrackStorefrontEventInput(input);
    } catch {
      // A throwing getter or Proxy from the host page breaks the schema like
      // any other bad input; it must not reach the caller as an exception.
      event = null;
    }

    if (event === null) {
      this.emitLater({ code: 'VALIDATION', eventName, attempt: 1 });
      return;
    }

    const name = event.name;
    const body = JSON.stringify(
      buildStorefrontEventRequest(event, this.deps.createEventId()),
    );
    queueMicrotask(() => {
      void this.deliver(name, body);
    });
  }

  /**
   * Stops pending retries and any later emission or send.
   */
  dispose(): void {
    this.disposed = true;
    this.client.dispose();
  }

  private async deliver(name: StorefrontEventName, body: string) {
    if (this.disposed) return;
    const failure = await this.client.post(this.deps.options.eventsPath, body);
    if (failure === null) return;
    this.emitLater({
      code: failure.code,
      eventName: name,
      ...(failure.status === undefined ? {} : { status: failure.status }),
      attempt: failure.attempt,
    });
  }

  // Emitting from a microtask keeps listener code off the caller's stack
  // and out of the delivery promise: a throwing listener becomes an ordinary
  // uncaught error instead of an exception at the call site.
  private emitLater(payload: StorefrontEventErrorPayload): void {
    queueMicrotask(() => {
      if (!this.disposed) this.deps.emitError(payload);
    });
  }
}
