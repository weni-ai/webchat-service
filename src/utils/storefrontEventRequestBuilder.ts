import type {
  OfferFormat,
  StorefrontEventName,
  TrackStorefrontEventInput,
  VisitMode,
} from '../modules/storefrontEvents/registry';

export interface StorefrontEventWire {
  event_id: string;
  event_name: StorefrontEventName;
  attributes: {
    visit_mode: VisitMode;
    offer_format: OfferFormat;
  };
}

export interface StorefrontEventRequestBody {
  events: [StorefrontEventWire];
}

/**
 * Wire body for `POST /_v/private/storefront-events` (agentic-cx 1.1.0),
 * one event per request. This is the only place storefront events use
 * snake_case.
 *
 * @param input An input already accepted by `parseTrackStorefrontEventInput`.
 * @param eventId UUID v4 reused on every retry of this event.
 */
export function buildStorefrontEventRequest(
  input: TrackStorefrontEventInput,
  eventId: string,
): StorefrontEventRequestBody {
  return {
    events: [
      {
        event_id: eventId,
        event_name: input.name,
        attributes: {
          visit_mode: input.attributes.visitMode,
          offer_format: input.attributes.offerFormat,
        },
      },
    ],
  };
}
