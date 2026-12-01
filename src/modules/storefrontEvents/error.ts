export type StorefrontEventDeliveryCode = 'HTTP' | 'NETWORK' | 'TIMEOUT';

export type StorefrontEventErrorCode =
  | 'VALIDATION'
  | StorefrontEventDeliveryCode;

/**
 * Payload of `storefrontEvent:error`. Closed by the contract: it never
 * carries the event id, shopper data or the response body.
 */
export interface StorefrontEventErrorPayload {
  code: StorefrontEventErrorCode;
  eventName: string;
  status?: number;
  attempt: number;
}

/**
 * Final delivery failure of one storefront event, after the bounded retry.
 */
export class StorefrontEventDeliveryError extends Error {
  readonly code: StorefrontEventDeliveryCode;

  readonly attempt: number;

  readonly status?: number;

  constructor(
    code: StorefrontEventDeliveryCode,
    attempt: number,
    status?: number,
  ) {
    super(code);
    this.name = 'StorefrontEventDeliveryError';
    this.code = code;
    this.attempt = attempt;
    this.status = status;
  }
}
