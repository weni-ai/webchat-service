import { buildBackInStockRequest } from '../backInStockRequestBuilder';

const base = {
  name: 'Ana',
  phone: '5511988887777',
  skuId: '27',
  seller: '1',
  salesChannel: '1',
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

describe('buildBackInStockRequest measurement fields', () => {
  it('adds visit_mode and offer_format when both are valid', () => {
    expect(
      buildBackInStockRequest({
        ...base,
        visitMode: 'without_shopping_assistant',
        offerFormat: 'pill',
      }),
    ).toStrictEqual({
      ...legacyBody,
      visit_mode: 'without_shopping_assistant',
      offer_format: 'pill',
    });
  });

  it('keeps the 1.22.0 body when the fields are absent', () => {
    expect(buildBackInStockRequest(base)).toStrictEqual(legacyBody);
  });

  it.each([
    [{ visitMode: 'unknown', offerFormat: 'banner' }, legacyBody],
    [{ visitMode: null, offerFormat: 3 }, legacyBody],
    [
      { visitMode: 'with_shopping_assistant', offerFormat: 'card' },
      { ...legacyBody, visit_mode: 'with_shopping_assistant' },
    ],
    [
      { visitMode: 'shopper@example.com', offerFormat: 'bubble' },
      { ...legacyBody, offer_format: 'bubble' },
    ],
  ])('omits each invalid field of %j', (fields, expected) => {
    expect(buildBackInStockRequest({ ...base, ...fields })).toStrictEqual(
      expected,
    );
  });
});
