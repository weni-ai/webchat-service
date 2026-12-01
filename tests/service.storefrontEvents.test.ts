import WeniWebchatService, { SERVICE_EVENTS } from '../src/index';

const EVENTS_PATH = '/_v/private/storefront-events';
const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const offerShown = {
  name: 'back_in_stock_offer_shown',
  attributes: { visitMode: 'without_shopping_assistant', offerFormat: 'pill' },
};

function response(status: number, body: unknown = {}) {
  return { status, json: async () => body };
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

function create(extra: Record<string, unknown> = {}) {
  const service = new WeniWebchatService({
    socketUrl: 'wss://example.test/socket',
    channelUuid: 'channel-1',
    connectOn: 'manual',
    ...extra,
  });
  const errors: unknown[] = [];
  service.on(SERVICE_EVENTS.STOREFRONT_EVENT_ERROR, (payload: unknown) =>
    errors.push(payload),
  );
  return { service, errors };
}

async function flush() {
  for (let index = 0; index < 20; index += 1) {
    await Promise.resolve();
  }
}

describe('WeniWebchatService storefront events', () => {
  const fetchMock = jest.fn();

  beforeEach(() => {
    global.localStorage = {
      getItem: jest.fn(),
      setItem: jest.fn(),
      removeItem: jest.fn(),
      clear: jest.fn(),
    } as unknown as Storage;
    fetchMock.mockReset();
    global.fetch = fetchMock;
    jest.useFakeTimers({ doNotFake: ['queueMicrotask'] });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('trackStorefrontEvent delivery', () => {
    const cases = [
      'back_in_stock_offer_shown',
      'back_in_stock_panel_opened',
    ].flatMap((name) =>
      ['bubble', 'pill'].flatMap((offerFormat) =>
        ['with_shopping_assistant', 'without_shopping_assistant'].map(
          (visitMode) => ({ name, visitMode, offerFormat }),
        ),
      ),
    );

    it.each(cases)(
      'sends exactly one closed event for $name / $offerFormat / $visitMode',
      async ({ name, visitMode, offerFormat }) => {
        fetchMock.mockResolvedValue(response(202, { accepted: true }));
        const { service, errors } = create();

        service.trackStorefrontEvent({
          name,
          attributes: { visitMode, offerFormat },
        });
        await flush();

        expect(fetchMock).toHaveBeenCalledTimes(1);
        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toBe(EVENTS_PATH);
        expect(init).toMatchObject({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          keepalive: true,
        });
        const body = JSON.parse(init.body);
        expect(body).toStrictEqual({
          events: [
            {
              event_id: expect.stringMatching(UUID_V4),
              event_name: name,
              attributes: { visit_mode: visitMode, offer_format: offerFormat },
            },
          ],
        });
        expect(errors).toEqual([]);
      },
    );

    it('returns undefined and sends only after the caller returns', async () => {
      fetchMock.mockResolvedValue(response(202));
      const { service } = create();

      expect(service.trackStorefrontEvent(offerShown)).toBeUndefined();
      expect(fetchMock).not.toHaveBeenCalled();

      await flush();
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('snapshots the input so a later mutation changes nothing', async () => {
      fetchMock.mockResolvedValue(response(202));
      const { service } = create();
      const input = {
        name: 'back_in_stock_offer_shown',
        attributes: {
          visitMode: 'with_shopping_assistant',
          offerFormat: 'bubble',
        },
      };

      service.trackStorefrontEvent(input);
      input.attributes.offerFormat = 'pill';
      await flush();

      const body = JSON.parse(fetchMock.mock.calls[0][1].body);
      expect(body.events[0].attributes.offer_format).toBe('bubble');
    });

    it('gives each call its own event_id', async () => {
      fetchMock.mockResolvedValue(response(202));
      const { service } = create();

      service.trackStorefrontEvent(offerShown);
      service.trackStorefrontEvent(offerShown);
      await flush();

      const ids = fetchMock.mock.calls.map(
        ([, init]) => JSON.parse(init.body).events[0].event_id,
      );
      expect(ids).toHaveLength(2);
      expect(ids[0]).not.toBe(ids[1]);
    });

    it('treats 202 accepted false as success', async () => {
      fetchMock.mockResolvedValue(
        response(202, { accepted: false, reason: 'feature_inactive' }),
      );
      const { service, errors } = create();

      service.trackStorefrontEvent(offerShown);
      await flush();
      await jest.advanceTimersByTimeAsync(1000);

      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(errors).toEqual([]);
    });

    it('retries 503 once with the same event_id and stays silent on success', async () => {
      fetchMock
        .mockResolvedValueOnce(response(503))
        .mockResolvedValueOnce(response(202));
      const { service, errors } = create();

      service.trackStorefrontEvent(offerShown);
      await flush();
      await jest.advanceTimersByTimeAsync(499);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      await jest.advanceTimersByTimeAsync(1);
      await flush();

      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(fetchMock.mock.calls[1][1].body).toBe(
        fetchMock.mock.calls[0][1].body,
      );
      expect(errors).toEqual([]);
    });

    it('retries after a 5 s timeout', async () => {
      fetchMock
        .mockImplementationOnce(neverSettles)
        .mockResolvedValueOnce(response(202));
      const { service, errors } = create();

      service.trackStorefrontEvent(offerShown);
      await flush();
      await jest.advanceTimersByTimeAsync(5500);
      await flush();

      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(errors).toEqual([]);
    });

    it('honors a custom eventsPath and maxRetries 0', async () => {
      fetchMock.mockResolvedValue(response(503));
      const { service, errors } = create({
        storefrontEvents: { eventsPath: '/custom/events', maxRetries: 0 },
      });

      service.trackStorefrontEvent(offerShown);
      await flush();
      await jest.advanceTimersByTimeAsync(1000);
      await flush();

      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(fetchMock.mock.calls[0][0]).toBe('/custom/events');
      expect(errors).toStrictEqual([
        {
          code: 'HTTP',
          eventName: 'back_in_stock_offer_shown',
          status: 503,
          attempt: 1,
        },
      ]);
    });
  });

  describe('storefrontEvent:error', () => {
    it.each([400, 401, 403, 404, 413])(
      'drops HTTP %i without a retry',
      async (status) => {
        fetchMock.mockResolvedValue(response(status));
        const { service, errors } = create();

        service.trackStorefrontEvent(offerShown);
        await flush();
        await jest.advanceTimersByTimeAsync(1000);
        await flush();

        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(errors).toStrictEqual([
          {
            code: 'HTTP',
            eventName: 'back_in_stock_offer_shown',
            status,
            attempt: 1,
          },
        ]);
      },
    );

    it.each([429, 503])('drops HTTP %i after one retry', async (status) => {
      fetchMock.mockResolvedValue(response(status));
      const { service, errors } = create();

      service.trackStorefrontEvent(offerShown);
      await flush();
      await jest.advanceTimersByTimeAsync(500);
      await flush();

      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(errors).toStrictEqual([
        {
          code: 'HTTP',
          eventName: 'back_in_stock_offer_shown',
          status,
          attempt: 2,
        },
      ]);
    });

    it('drops NETWORK after one retry, without status', async () => {
      fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
      const { service, errors } = create();

      service.trackStorefrontEvent(offerShown);
      await flush();
      await jest.advanceTimersByTimeAsync(500);
      await flush();

      expect(errors).toStrictEqual([
        { code: 'NETWORK', eventName: 'back_in_stock_offer_shown', attempt: 2 },
      ]);
    });

    it('drops TIMEOUT after two aborted attempts', async () => {
      fetchMock.mockImplementation(neverSettles);
      const { service, errors } = create();

      service.trackStorefrontEvent(offerShown);
      await flush();
      await jest.advanceTimersByTimeAsync(10500);
      await flush();

      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(errors).toStrictEqual([
        { code: 'TIMEOUT', eventName: 'back_in_stock_offer_shown', attempt: 2 },
      ]);
    });

    it('reports NETWORK when fetch is unavailable', async () => {
      (global as { fetch?: unknown }).fetch = undefined;
      const { service, errors } = create();

      expect(() => service.trackStorefrontEvent(offerShown)).not.toThrow();
      await flush();
      await jest.advanceTimersByTimeAsync(500);
      await flush();

      expect(errors).toStrictEqual([
        { code: 'NETWORK', eventName: 'back_in_stock_offer_shown', attempt: 2 },
      ]);
    });

    const attributes = {
      visitMode: 'with_shopping_assistant',
      offerFormat: 'pill',
    };

    it.each([
      ['null', null, ''],
      ['undefined', undefined, ''],
      ['a string', 'back_in_stock_offer_shown', ''],
      [
        'missing attributes',
        { name: 'back_in_stock_offer_shown' },
        'back_in_stock_offer_shown',
      ],
      [
        'an unknown name',
        { name: 'offer_clicked', attributes },
        'offer_clicked',
      ],
      [
        'a server-only name',
        { name: 'back_in_stock_subscription_created', attributes },
        'back_in_stock_subscription_created',
      ],
      [
        'an unknown visitMode',
        {
          name: 'back_in_stock_offer_shown',
          attributes: { visitMode: 'unknown', offerFormat: 'pill' },
        },
        'back_in_stock_offer_shown',
      ],
      [
        'an unknown offerFormat',
        {
          name: 'back_in_stock_panel_opened',
          attributes: {
            visitMode: 'with_shopping_assistant',
            offerFormat: 'banner',
          },
        },
        'back_in_stock_panel_opened',
      ],
      [
        'an extra attributes.skuId',
        {
          name: 'back_in_stock_offer_shown',
          attributes: { ...attributes, skuId: '27' },
        },
        'back_in_stock_offer_shown',
      ],
      [
        'an extra top-level sessionId',
        { name: 'back_in_stock_offer_shown', attributes, sessionId: 's-1' },
        'back_in_stock_offer_shown',
      ],
    ])(
      'reports VALIDATION for %s and sends nothing',
      async (_label, input, eventName) => {
        const { service, errors } = create();

        expect(() => service.trackStorefrontEvent(input)).not.toThrow();
        await flush();

        expect(fetchMock).not.toHaveBeenCalled();
        expect(errors).toStrictEqual([
          { code: 'VALIDATION', eventName, attempt: 1 },
        ]);
      },
    );

    it('leaves no unhandled rejection on the failure paths', async () => {
      jest.useRealTimers();
      const unhandled = jest.fn();
      process.on('unhandledRejection', unhandled);
      try {
        fetchMock
          .mockRejectedValueOnce(new TypeError('Failed to fetch'))
          .mockResolvedValueOnce(response(400))
          .mockResolvedValueOnce(response(503));
        const { service, errors } = create({
          storefrontEvents: { maxRetries: 0 },
        });

        service.trackStorefrontEvent(offerShown);
        service.trackStorefrontEvent(offerShown);
        service.trackStorefrontEvent(offerShown);
        service.trackStorefrontEvent(null);
        await new Promise((resolve) => setTimeout(resolve, 20));

        expect(errors).toHaveLength(4);
        expect(unhandled).not.toHaveBeenCalled();
      } finally {
        process.off('unhandledRejection', unhandled);
      }
    });

    it('reports VALIDATION instead of throwing on a hostile getter', async () => {
      const { service, errors } = create();
      const hostile = {
        get name(): string {
          throw new Error('boom');
        },
      };

      expect(() => service.trackStorefrontEvent(hostile)).not.toThrow();
      await flush();

      expect(fetchMock).not.toHaveBeenCalled();
      expect(errors).toStrictEqual([
        { code: 'VALIDATION', eventName: '', attempt: 1 },
      ]);
    });
  });

  describe('destroy', () => {
    it('cancels the pending retry, leaves no timers and ignores later calls', async () => {
      fetchMock.mockResolvedValue(response(503));
      const { service } = create();

      service.trackStorefrontEvent(offerShown);
      await flush();
      expect(fetchMock).toHaveBeenCalledTimes(1);

      service.destroy();
      expect(jest.getTimerCount()).toBe(0);

      await jest.advanceTimersByTimeAsync(1000);
      service.trackStorefrontEvent(offerShown);
      await flush();
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
  });

  describe('storefrontEvents option validation', () => {
    it.each([
      ['not an object', 'x'],
      ['an empty eventsPath', { eventsPath: ' ' }],
      ['timeoutMs 0', { timeoutMs: 0 }],
      ['a fractional timeoutMs', { timeoutMs: 1.5 }],
      ['maxRetries 2', { maxRetries: 2 }],
      ['a negative maxRetries', { maxRetries: -1 }],
      ['a negative retryBaseDelayMs', { retryBaseDelayMs: -1 }],
    ])('throws for %s', (_label, storefrontEvents) => {
      expect(() => create({ storefrontEvents })).toThrow(/storefrontEvents/);
    });

    it('ignores unknown keys', () => {
      expect(() =>
        create({ storefrontEvents: { batchSize: 10 } }),
      ).not.toThrow();
    });
  });

  describe('subscribeBackInStock measurement fields', () => {
    const subscribeInput = {
      name: 'Ana',
      phone: '5511988887777',
      skuId: '27',
      language: 'pt',
    };

    const legacyBody = {
      sku_id: '27',
      phone: '5511988887777',
      name: 'Ana',
      seller: '1',
      sales_channel: '1',
      locale: 'pt-BR',
    };

    it('sends visit_mode and offer_format alongside the existing fields', async () => {
      fetchMock.mockResolvedValue(response(200, { accepted: true }));
      const { service } = create();

      await expect(
        service.subscribeBackInStock({
          ...subscribeInput,
          visitMode: 'without_shopping_assistant',
          offerFormat: 'pill',
        }),
      ).resolves.toEqual({ accepted: true });

      expect(fetchMock.mock.calls[0][0]).toBe(
        '/_v/private/availability-notify/subscribe',
      );
      expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toStrictEqual({
        ...legacyBody,
        visit_mode: 'without_shopping_assistant',
        offer_format: 'pill',
      });
    });

    it.each([
      ['absent', {}],
      ['invalid', { visitMode: 'unknown', offerFormat: 'banner' }],
    ])(
      'sends the 1.22.0 body and still subscribes when the fields are %s',
      async (_label, fields) => {
        fetchMock.mockResolvedValue(response(200, { accepted: true }));
        const { service } = create();

        await expect(
          service.subscribeBackInStock({ ...subscribeInput, ...fields }),
        ).resolves.toEqual({ accepted: true });

        expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toStrictEqual(
          legacyBody,
        );
      },
    );
  });
});
