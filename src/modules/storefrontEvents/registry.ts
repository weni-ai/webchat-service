export const STOREFRONT_EVENT_NAMES = [
  'back_in_stock_offer_shown',
  'back_in_stock_panel_opened',
] as const;

export const VISIT_MODES = [
  'with_shopping_assistant',
  'without_shopping_assistant',
] as const;

export const OFFER_FORMATS = ['bubble', 'pill'] as const;

export type StorefrontEventName = (typeof STOREFRONT_EVENT_NAMES)[number];

export type VisitMode = (typeof VISIT_MODES)[number];

export type OfferFormat = (typeof OFFER_FORMATS)[number];

export interface StorefrontEventAttributes {
  visitMode: VisitMode;
  offerFormat: OfferFormat;
}

export interface TrackStorefrontEventInput {
  name: StorefrontEventName;
  attributes: StorefrontEventAttributes;
}

const INPUT_KEYS = ['name', 'attributes'];

const ATTRIBUTE_KEYS = ['visitMode', 'offerFormat'];

function isOneOf<T extends string>(
  list: readonly T[],
  value: unknown,
): value is T {
  return (
    typeof value === 'string' && (list as readonly string[]).includes(value)
  );
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasOnlyKeys(
  value: Record<string, unknown>,
  allowed: readonly string[],
): boolean {
  return Object.keys(value).every((key) => allowed.includes(key));
}

export function isStorefrontEventName(
  value: unknown,
): value is StorefrontEventName {
  return isOneOf(STOREFRONT_EVENT_NAMES, value);
}

export function isVisitMode(value: unknown): value is VisitMode {
  return isOneOf(VISIT_MODES, value);
}

export function isOfferFormat(value: unknown): value is OfferFormat {
  return isOneOf(OFFER_FORMATS, value);
}

/**
 * Checks a `trackStorefrontEvent` argument against the closed schema
 * (webchat-service-storefront-events 1.0.0). Extra keys are refused rather
 * than stripped, so a caller that adds shopper data sends nothing.
 *
 * @param input Value received from the host page.
 * @returns A fresh copy of the input, or `null` when it breaks the schema.
 */
export function parseTrackStorefrontEventInput(
  input: unknown,
): TrackStorefrontEventInput | null {
  if (!isPlainObject(input) || !hasOnlyKeys(input, INPUT_KEYS)) return null;

  const { name, attributes } = input;
  if (!isStorefrontEventName(name) || !isPlainObject(attributes)) return null;
  if (!hasOnlyKeys(attributes, ATTRIBUTE_KEYS)) return null;

  const { visitMode, offerFormat } = attributes;
  if (!isVisitMode(visitMode) || !isOfferFormat(offerFormat)) return null;

  return { name, attributes: { visitMode, offerFormat } };
}
