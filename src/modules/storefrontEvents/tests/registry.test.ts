import {
  isOfferFormat,
  isVisitMode,
  parseTrackStorefrontEventInput,
} from '../registry';

describe('parseTrackStorefrontEventInput', () => {
  it.each([
    {
      name: 'back_in_stock_offer_shown',
      attributes: {
        visitMode: 'without_shopping_assistant',
        offerFormat: 'pill',
      },
    },
    {
      name: 'back_in_stock_panel_opened',
      attributes: {
        visitMode: 'with_shopping_assistant',
        offerFormat: 'bubble',
      },
    },
  ])('accepts the schema example %j as a fresh copy', (input) => {
    const parsed = parseTrackStorefrontEventInput(input);
    expect(parsed).toStrictEqual(input);
    expect(parsed).not.toBe(input);
    expect(parsed?.attributes).not.toBe(input.attributes);
  });

  const attributes = {
    visitMode: 'with_shopping_assistant',
    offerFormat: 'pill',
  };

  it.each([
    ['null', null],
    ['undefined', undefined],
    ['a string', 'back_in_stock_offer_shown'],
    ['an array', [{ name: 'back_in_stock_offer_shown', attributes }]],
    ['missing attributes', { name: 'back_in_stock_offer_shown' }],
    [
      'attributes as an array',
      { name: 'back_in_stock_offer_shown', attributes: [] },
    ],
    ['an unknown name', { name: 'back_in_stock_offer_clicked', attributes }],
    [
      'a server-only name',
      { name: 'back_in_stock_subscription_created', attributes },
    ],
    [
      'an unknown visitMode',
      {
        name: 'back_in_stock_offer_shown',
        attributes: { visitMode: 'unknown', offerFormat: 'pill' },
      },
    ],
    [
      'an unknown offerFormat',
      {
        name: 'back_in_stock_offer_shown',
        attributes: {
          visitMode: 'with_shopping_assistant',
          offerFormat: 'banner',
        },
      },
    ],
    [
      'a missing offerFormat',
      {
        name: 'back_in_stock_offer_shown',
        attributes: { visitMode: 'with_shopping_assistant' },
      },
    ],
    [
      'an extra attribute',
      {
        name: 'back_in_stock_offer_shown',
        attributes: { ...attributes, skuId: '27' },
      },
    ],
    [
      'an extra top-level key',
      { name: 'back_in_stock_offer_shown', attributes, sessionId: 's-1' },
    ],
  ])('refuses %s', (_label, input) => {
    expect(parseTrackStorefrontEventInput(input)).toBeNull();
  });
});

describe('measurement guards', () => {
  it('accepts only the closed visit modes', () => {
    expect(isVisitMode('with_shopping_assistant')).toBe(true);
    expect(isVisitMode('without_shopping_assistant')).toBe(true);
    expect(isVisitMode('unknown')).toBe(false);
    expect(isVisitMode(undefined)).toBe(false);
  });

  it('accepts only the closed offer formats', () => {
    expect(isOfferFormat('bubble')).toBe(true);
    expect(isOfferFormat('pill')).toBe(true);
    expect(isOfferFormat('Pill')).toBe(false);
    expect(isOfferFormat(1)).toBe(false);
  });
});
