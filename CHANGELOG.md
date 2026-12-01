# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- `trackStorefrontEvent({ name, attributes: { visitMode, offerFormat } })`, which sends `back_in_stock_offer_shown` and `back_in_stock_panel_opened` to the store's `POST /_v/private/storefront-events` route. It never throws and never delays the caller. Each event gets an `event_id`, is sent with `fetch` `keepalive`, times out after 5 s, and is retried once on network error, timeout, `429` or `5xx` with the same `event_id`; then it is dropped.
- `storefrontEvent:error` event (`SERVICE_EVENTS.STOREFRONT_EVENT_ERROR`) with `{ code: 'VALIDATION' | 'HTTP' | 'NETWORK' | 'TIMEOUT', eventName, status?, attempt }`.
- `storefrontEvents` initialization option (`eventsPath`, `timeoutMs`, `maxRetries` 0 or 1, `retryBaseDelayMs`), with defaults matching the route contract.
- Optional `visitMode` and `offerFormat` on `subscribeBackInStock`, sent as `visit_mode` and `offer_format`. Missing or invalid values are omitted and never refuse the subscription.
- TypeScript declarations for `VisitMode`, `OfferFormat`, `StorefrontEventName`, `TrackStorefrontEventInput`, `StorefrontEventErrorPayload` and `StorefrontEventsOptions`.

## [1.22.0] - 2026-11-25

### Added

- Support for Shopping Assistant streaming component WebSocket frames (`stream_component_hint`, `stream_component`, `stream_text_end`, and extended `stream_end` with `quick_replies`, `list_message` including optional `item_count`, and `cta_message`), normalized to camelCase `componentHints` and `streamPhase` (`streaming_text` | `awaiting_components` | `completed`) on emitted `Message` objects.
- Exported `COMPONENT_TYPES` and `STREAM_PHASES` constants and updated TypeScript declarations (`src/types/index.d.ts`) for `ComponentHint`, `StreamPhase`, `ListMessage`, `CtaMessage`, and `Message.status` (`'streaming'`).
- Automatic stream finalization on WebSocket `disconnected` and `closed` transitions, clearing active `componentHints` and preserving received text without error UI.
- Transient streaming fields (`componentHints`, `streamPhase`, and `status: 'streaming'`) are stripped before persisting sessions to browser storage and on session restore so reloads never replay skeletons or animations.

### Fixed

- `HistoryManager.processHistory` now restores validated `cta_message` payloads (with unescaped `http(s)` URLs) and `HistoryManager.merge` backfills `cta_message` on cached entries lacking it.

## [1.21.0] - 2026-11-06

### Added

- `evaluateBackInStockOffer`, `validateBackInStockContact`, and `subscribeBackInStock` decide whether to offer a back-in-stock notice, check the contact, and POST the storefront subscribe route. Failures emit `backInStock:error` and success emits `backInStock:subscribed`.
- Optional `backInStock` init object (`subscribePath`, `timeoutMs`, `maxRetries`, `retryBaseDelayMs`). Omitting it keeps the defaults: `/_v/private/availability-notify/subscribe`, 10 seconds, 2 retries, and a 500 ms base delay.
- Runtime dependency `libphonenumber-js` for phone validation. CommonJS and ESM builds leave `libphonenumber-js/max` external. The UMD build bundles it.

## [1.20.0] - 2026-11-05

### Added

- Incoming and history messages expose the optional `customData` field when the socket sends `message.custom_data` as a JSON object. Inner keys are passed through unchanged. The field is kept in `state.messages` and in the stored session conversation, and `getHistory` fills it into a cached message that lacks it. A `custom_data` that is not an object is dropped with a warning and the message is still delivered.

## [1.19.3] - 2026-10-30

### Fixed

- Outgoing image, video, audio, and file messages preview from a blob URL while the upload is in progress. Browser storage keeps the message only after the socket ack replaces that preview with the official http(s) link, so a media send no longer overflows the quota and clears the conversation.

## [1.19.1] - 2026-10-08

### Added

- Add optional `image` support to add-to-cart items

## [1.19.0] - 2026-10-07

### Added

- Socket events with `type: stream_rationale` update the thinking indicator text for the active stream and are not stored as chat messages

## [1.18.0] - 2026-10-01

### Added

- Incoming messages with `message_kind: rationale` update the thinking indicator text (`state.thinkingText`) and are not stored as chat messages
- Public `setThinkingText(text)` and the `thinking:text:changed` event

## [1.10.3] - 2026-04-08

### Added

- feat: voice mode feature flag
