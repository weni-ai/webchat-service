import { StorefrontEventDeliveryError } from '../modules/storefrontEvents/error';

export interface StorefrontEventsClientOptions {
  timeoutMs: number;
  maxRetries: number;
  retryBaseDelayMs: number;
}

type Timer = ReturnType<typeof setTimeout>;

function isAbortError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error != null &&
    'name' in error &&
    (error as { name?: string }).name === 'AbortError'
  );
}

function isRetriable(failure: StorefrontEventDeliveryError): boolean {
  if (failure.code !== 'HTTP') return true;
  const status = failure.status ?? 0;
  return status === 429 || status >= 500;
}

/**
 * POST helper for the storefront events route. A retry re-sends the same
 * serialized body, so the server drops it by `event_id` if the first attempt
 * did land. The delay is `retryBaseDelayMs * 2^(attempt - 1)`.
 */
export class StorefrontEventsClient {
  private readonly timers = new Map<Timer, () => void>();

  private disposed = false;

  constructor(private readonly options: StorefrontEventsClientOptions) {}

  /**
   * Sends one serialized batch. Never rejects.
   *
   * @param path Same-origin path of the events route.
   * @param body JSON string of the batch.
   * @returns `null` on any 2xx, otherwise the last failure.
   */
  async post(
    path: string,
    body: string,
  ): Promise<StorefrontEventDeliveryError | null> {
    const attempts = this.options.maxRetries + 1;
    let attempt = 1;
    let failure = await this.once(path, body, attempt);

    while (
      failure !== null &&
      isRetriable(failure) &&
      attempt < attempts &&
      !this.disposed
    ) {
      await this.wait(this.options.retryBaseDelayMs * 2 ** (attempt - 1));
      if (this.disposed) break;
      attempt += 1;
      failure = await this.once(path, body, attempt);
    }

    return failure;
  }

  /**
   * Clears every pending timeout and retry delay. A request already in
   * flight is left to the browser, which is what `keepalive` is for.
   */
  dispose(): void {
    this.disposed = true;
    this.timers.forEach((release, timer) => {
      clearTimeout(timer);
      release();
    });
    this.timers.clear();
  }

  private async once(
    path: string,
    body: string,
    attempt: number,
  ): Promise<StorefrontEventDeliveryError | null> {
    const controller = new AbortController();
    const timer = this.schedule(
      this.options.timeoutMs,
      () => controller.abort(),
      () => {},
    );

    try {
      // keepalive lets the request outlive a navigation away from the PDP,
      // which is exactly when an appearance tends to be recorded.
      const response = await fetch(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        keepalive: true,
        body,
        signal: controller.signal,
      });
      // The 2xx body is ignored on purpose: `accepted: false` means the
      // server dropped the event deliberately, which is not a failure.
      if (response.status >= 200 && response.status < 300) return null;
      return new StorefrontEventDeliveryError('HTTP', attempt, response.status);
    } catch (error) {
      return new StorefrontEventDeliveryError(
        isAbortError(error) ? 'TIMEOUT' : 'NETWORK',
        attempt,
      );
    } finally {
      clearTimeout(timer);
      this.timers.delete(timer);
    }
  }

  private wait(ms: number): Promise<void> {
    return new Promise((resolve) => {
      this.schedule(ms, resolve, resolve);
    });
  }

  private schedule(ms: number, onFire: () => void, onDispose: () => void) {
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      onFire();
    }, ms);
    this.timers.set(timer, onDispose);
    return timer;
  }
}
