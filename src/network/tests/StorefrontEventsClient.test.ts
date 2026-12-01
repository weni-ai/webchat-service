import { StorefrontEventsClient } from '../StorefrontEventsClient';

const PATH = '/_v/private/storefront-events';
const BODY = '{"events":[]}';

function response(status: number) {
  return { status, json: async () => ({}) };
}

function neverSettles(_url: string, init: { signal: AbortSignal }) {
  return new Promise((_resolve, reject) => {
    init.signal.addEventListener('abort', () => {
      const error = new Error('aborted');
      error.name = 'AbortError';
      reject(error);
    });
  });
}

function create(maxRetries = 1) {
  return new StorefrontEventsClient({
    timeoutMs: 5000,
    maxRetries,
    retryBaseDelayMs: 500,
  });
}

describe('StorefrontEventsClient', () => {
  const fetchMock = jest.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock;
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('posts with keepalive and same-origin credentials and resolves null on 2xx', async () => {
    fetchMock.mockResolvedValue(response(202));

    await expect(create().post(PATH, BODY)).resolves.toBeNull();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(PATH, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      keepalive: true,
      body: BODY,
      signal: expect.any(AbortSignal),
    });
    expect(jest.getTimerCount()).toBe(0);
  });

  it.each([400, 401, 403, 404, 413])(
    'does not retry HTTP %i',
    async (status) => {
      fetchMock.mockResolvedValue(response(status));

      await expect(create().post(PATH, BODY)).resolves.toMatchObject({
        code: 'HTTP',
        status,
        attempt: 1,
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    },
  );

  it.each([429, 500, 503])(
    'retries HTTP %i once after 500 ms with the same body',
    async (status) => {
      fetchMock.mockResolvedValue(response(status));
      const pending = create().post(PATH, BODY);

      await jest.advanceTimersByTimeAsync(499);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      await jest.advanceTimersByTimeAsync(1);

      await expect(pending).resolves.toMatchObject({
        code: 'HTTP',
        status,
        attempt: 2,
      });
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(fetchMock.mock.calls[1][1].body).toBe(BODY);
    },
  );

  it('maps a rejected fetch to NETWORK after the retry', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    const pending = create().post(PATH, BODY);
    await jest.advanceTimersByTimeAsync(500);

    const failure = await pending;
    expect(failure).toMatchObject({ code: 'NETWORK', attempt: 2 });
    expect(failure?.status).toBeUndefined();
  });

  it('maps the 5 s abort to TIMEOUT after the retry', async () => {
    fetchMock.mockImplementation(neverSettles);
    const pending = create().post(PATH, BODY);

    await jest.advanceTimersByTimeAsync(5000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(500);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await jest.advanceTimersByTimeAsync(5000);

    await expect(pending).resolves.toMatchObject({
      code: 'TIMEOUT',
      attempt: 2,
    });
  });

  it('sends once when maxRetries is 0', async () => {
    fetchMock.mockResolvedValue(response(503));

    await expect(create(0).post(PATH, BODY)).resolves.toMatchObject({
      code: 'HTTP',
      attempt: 1,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('stops before the retry and leaves no timers after dispose', async () => {
    fetchMock.mockResolvedValue(response(503));
    const client = create();
    const pending = client.post(PATH, BODY);
    await jest.advanceTimersByTimeAsync(100);
    expect(jest.getTimerCount()).toBe(1);

    client.dispose();

    expect(jest.getTimerCount()).toBe(0);
    await expect(pending).resolves.toMatchObject({ attempt: 1 });
    await jest.advanceTimersByTimeAsync(1000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
