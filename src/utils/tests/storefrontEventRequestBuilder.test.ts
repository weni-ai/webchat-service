import { buildStorefrontEventRequest } from '../storefrontEventRequestBuilder';

describe('buildStorefrontEventRequest', () => {
  it('builds the agentic-cx batch with one snake_case event', () => {
    expect(
      buildStorefrontEventRequest(
        {
          name: 'back_in_stock_offer_shown',
          attributes: {
            visitMode: 'without_shopping_assistant',
            offerFormat: 'pill',
          },
        },
        '3f6c2a1e-9b7d-4f0a-8c2e-5d1b7a9e4c10',
      ),
    ).toStrictEqual({
      events: [
        {
          event_id: '3f6c2a1e-9b7d-4f0a-8c2e-5d1b7a9e4c10',
          event_name: 'back_in_stock_offer_shown',
          attributes: {
            visit_mode: 'without_shopping_assistant',
            offer_format: 'pill',
          },
        },
      ],
    });
  });
});
