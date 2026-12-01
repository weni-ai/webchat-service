# Engineering Specification: Storefront events API

**Repository**: webchat-service — frontend

**Feature Branch**: `006-storefront-events-api`

**Created**: 2026-12-01

**Status**: Draft

## Inheritance from Product Spec

- Product Spec: Back in stock com pílula pulsante (novo formato da oferta) — https://github.com/weni-ai/vtex-cx-experience-specs/blob/f777eafc8ee72ba20f40e9538b6d49ec313b1515/specs/012-back-in-stock-launcher/spec.md
- Pinned version: commit `f777eafc8ee72ba20f40e9538b6d49ec313b1515` (no tag exists yet; the Product Spec is `Draft`, and the file is byte-identical at the architecture commit below)
- Architecture doc: https://github.com/weni-ai/vtex-cx-experience-specs/blob/89b84b08dd7f6cb0e36530b9848e96064a86409e/specs/012-back-in-stock-launcher/architecture.md — arch-v1, verdict `contract-only`, commit `89b84b08dd7f6cb0e36530b9848e96064a86409e` (tag `012-back-in-stock-launcher/arch-v1` not created yet)
- Inherited binding decisions: `BD-007` (no new shopper data, no permission or Settings change), `BD-008` (no feature flag, no A/B test), `BD-009` (SC-001 counting rule; the visit and appearance rules belong to the widget); architecture Cross-Cutting Conventions *Idempotency*, *Delivery and retry*, *Naming and casing*, *Privacy*, *Error model* and *Authentication and authorization*; contract `contracts/messages/webchat-service-storefront-events.schema.json` 1.0.0 (produced here) and `contracts/openapi.agentic-cx.yaml` 1.1.0 (consumed here). `BD-001` to `BD-006` govern the widget UI and do not constrain this repository.
- Scope of this spec: the `webchat-react` → `@weni/webchat-service` → `agentic-cx` slice of the storefront measurement flow. The library receives `trackStorefrontEvent` calls the widget already decided to make, validates them against the closed registry, assigns `event_id`, converts them to the snake_case wire format and delivers them to `POST /_v/private/storefront-events` with bounded retry. It forwards `visit_mode` and `offer_format` on the existing `subscribeBackInStock` body, and emits `storefrontEvent:error` on drop. The library sends nothing over the WebSocket for this feature.
- Divergences: none

## Scope in This Repository

**This repository implements**:

- `trackStorefrontEvent(input): void` on the `WeniWebchatService` facade, with the behavior fixed by the architecture contract 1.0.0: it never throws, never delays the caller, and returns nothing.
- Boundary validation of `input` against the closed registry (`name`, `attributes.visitMode`, `attributes.offerFormat`, no extra keys at either level).
- Wire building: `event_id` (UUID v4) and the camelCase-to-snake_case conversion to the `StorefrontEventBatch` body of `openapi.agentic-cx.yaml` 1.1.0.
- An HTTP transport adapter for the events route: `fetch` with `keepalive: true` and `credentials: 'same-origin'`, a 5 s timeout, and at most one retry on network error, timeout, `429` or `5xx`, reusing the same `event_id`. After that the event is dropped.
- The `storefrontEvents` initialization option (`eventsPath`, `timeoutMs`, `maxRetries`, `retryBaseDelayMs`) with the contract defaults, so that the widget passes nothing.
- The `storefrontEvent:error` emitted event (`SERVICE_EVENTS.STOREFRONT_EVENT_ERROR`), with payload `{ code, eventName, status?, attempt }`.
- Optional `visitMode` and `offerFormat` on `subscribeBackInStock`, sent as `visit_mode` and `offer_format` on the existing `/_v/private/availability-notify/subscribe` body.
- `src/types/index.d.ts`, `README.md` and `CHANGELOG.md` for a MINOR release (`1.22.0` → `1.23.0`).

**Out of scope here**:

- `webchat-react` (PR [weni-ai/webchat-react#181](https://github.com/weni-ai/webchat-react/pull/181), engineering spec `017-back-in-stock-pill`): the pill and panel, and deciding when to emit. It applies the once-per-visit appearance rule (FR-032) and the once-per-appearance panel rule (FR-033), derives `visitMode`, and excludes simulated (`source === 'manual'`) and `embedded` offers. This library does not re-apply or second-guess those rules.
- `agentic-cx`: the `POST /_v/private/storefront-events` route, `validateStorefrontSession`, the closed registry check on the server, the active-agent filter, and forwarding the two subscribe fields.
- `retail-setup`: ingest, `event_id` dedup for 24 h, datalake publication, and `back_in_stock_subscription_created` (server-only; FR-034).
- Deduplicating the same phone and SKU on the backend; the SC-001 query in Redshift.
- `evaluateBackInStockOffer`, `validateBackInStockContact`, and the existing `subscribeBackInStock` fields (`name`, `phone`, `skuId`, `seller`, `salesChannel`, `storeLocales`, `language`), their result and the `backInStock:*` events. None of them changes.

**Depends on**:

- `agentic-cx` 1.1.0 (architecture Delivery Sequence step 2), which serves `POST /_v/private/storefront-events` on the store origin. It accepts `{ events: [{ event_id, event_name, attributes: { visit_mode, offer_format } }] }` (1 to 20 events, ≤ 16 KB) and answers `202` on both forward and deliberate drop. It also accepts the optional `visit_mode` and `offer_format` on the subscribe route without validating their values. Until it ships, the library receives `404` and drops events with `storefrontEvent:error` (`code: 'HTTP'`, `status: 404`), and the subscribe route ignores the extra fields.
- `retail-setup` (step 1): dedups by `event_id`, which makes the client retry safe.
- `webchat-react`: bumps its `@weni/webchat-service` peer from `1.22.0` to `1.23.0`. Until then its `typeof service.trackStorefrontEvent === 'function'` guard makes the tracker a no-op.

## Current State

- `src/index.js` (1470 lines, above the XI limit): the facade. The constructor (lines 88–155) resolves `config.backInStock` against `DEFAULTS` and wires `BackInStockSubscription` with an `emit` callback. `subscribeBackInStock(input)` (line 679) delegates to it. `destroy()` (line 1087) revokes blob URLs, disconnects and removes listeners. There is no `trackStorefrontEvent` anywhere in the package, which is why the widget guards the call with `typeof`.
- `src/utils/backInStockRequestBuilder.ts`: `BackInStockRequestInput` and `buildBackInStockRequest` build the subscribe body from an explicit field list (`sku_id`, `phone`, `name`, `seller`, `sales_channel`, `locale`). Unknown input keys never reach the wire, which is why `1.22.0` silently ignores the widget's `visitMode` and `offerFormat` today. This file is one of the outbound builders where Principle XIV allows snake_case.
- `src/modules/backInStock/subscription.ts`: validates the contact, dedups in-flight calls by `sku_id:phone`, posts through `BackInStockClient`, and emits `backInStock:subscribed` and `backInStock:error`. Measurement fields do not affect validation, the dedup key or those events, and this spec keeps it that way.
- `src/network/BackInStockClient.ts`: the closest analogue for the new transport. It uses `fetch` with `credentials: 'same-origin'` and an `AbortController` timeout, retries on `NETWORK`, `TIMEOUT`, `429` and `5xx` with a `base * 2^(attempt-1)` delay, and throws a typed error. It has no `keepalive`, reads the response body, and is tied to `BackInStockError` and the subscribe semantics (10 s, 2 retries, awaited by the caller).
- `src/utils/constants.js`: `DEFAULTS.BACK_IN_STOCK_*` (lines 141–145) and `SERVICE_EVENTS.BACK_IN_STOCK_*` (lines 336–338) are the single source for back-in-stock defaults and event names. Storefront events get their own entries next to them.
- `src/utils/validators.js`: `validateConfig` (lines 12–80) validates `backInStock`, and returns early when it is absent. A second optional block needs a separate function so the early return does not skip it.
- `src/utils/helpers.js`: `generateUUID()` returns `crypto.randomUUID()` with an RFC 4122 v4-shaped fallback, which is enough for an `event_id` used only for dedup.
- `src/types/index.d.ts`: `ServiceConfig.backInStock` (lines 40–46), `subscribeBackInStock` (lines 580–588), and the generic `on(event: string, …)` (line 625). It needs the new method, option, event payload and subscribe fields.
- Tests: `tests/service.backInStock.test.ts` stubs `global.fetch` on the real facade, which is the pattern for the new facade flow test. `src/utils/tests/streamComponents.test.ts` is the colocated TypeScript test precedent. Jest runs in `jsdom` and matches `**/tests/**/*.test.ts`.

## Technical Approach

### Components Affected

| Component | Change | Why |
|-----------|--------|-----|
| `src/modules/storefrontEvents/registry.ts` | new | Single source of truth for the closed lists `STOREFRONT_EVENT_NAMES`, `VISIT_MODES` and `OFFER_FORMATS`, the type guards `isStorefrontEventName`, `isVisitMode` and `isOfferFormat`, and `parseTrackStorefrontEventInput(input)`. It returns the normalized camelCase input, or `null` when the input breaks schema 1.0.0 (not an object, unknown or server-only name, missing or out-of-list attribute, or any extra key). |
| `src/modules/storefrontEvents/StorefrontEventTracker.ts` | new | One instance per service. `track(input)` validates and builds the wire event synchronously, then schedules delivery or the `VALIDATION` error on a microtask, so the caller returns first. It maps the final delivery failure to the `storefrontEvent:error` payload. `dispose()` stops pending retries and later emissions. |
| `src/utils/storefrontEventRequestBuilder.ts` | new | Outbound wire builder (snake_case allowed by XIV): `buildStorefrontEventRequest(input, eventId)` → `{ events: [{ event_id, event_name, attributes: { visit_mode, offer_format } }] }`. |
| `src/network/StorefrontEventsClient.ts` | new | HTTP adapter for the events route: POST with `keepalive: true`, `credentials: 'same-origin'`, JSON body and an `AbortController` timeout. It retries on `NETWORK`, `TIMEOUT`, `429` and `5xx`, never on other `4xx`, up to `maxRetries`, waiting `retryBaseDelayMs * 2^(attempt-1)` and sending the same body. Any `2xx` is success, and the body is not read. It rejects with a typed `{ code, status?, attempt }` failure, tracks its timers, and clears them on `dispose()`. |
| `src/utils/backInStockRequestBuilder.ts` | modified | `BackInStockRequestInput` gains `visitMode?` and `offerFormat?`. `BackInStockRequestBody` gains optional `visit_mode?` and `offer_format?`, added only when the input value passes `isVisitMode` / `isOfferFormat`. Otherwise the key is omitted. |
| `src/utils/constants.js` | modified | `DEFAULTS.STOREFRONT_EVENTS_PATH: '/_v/private/storefront-events'`, `STOREFRONT_EVENTS_TIMEOUT_MS: 5000`, `STOREFRONT_EVENTS_MAX_RETRIES: 1`, `STOREFRONT_EVENTS_RETRY_BASE_DELAY_MS: 500`; `SERVICE_EVENTS.STOREFRONT_EVENT_ERROR: 'storefrontEvent:error'`. |
| `src/utils/validators.js` | modified | Extract the `backInStock` block into `validateBackInStockOptions`, and add `validateStorefrontEventsOptions`: `eventsPath` is a non-empty string, `timeoutMs` an integer ≥ 1, `maxRetries` an integer in `0..1`, and `retryBaseDelayMs` a finite number ≥ 0. Unknown keys are ignored, as for `backInStock`. |
| `src/index.js` | modified (thin wiring only) | Resolve `config.storefrontEvents` against `DEFAULTS` and construct `StorefrontEventTracker` with the emit callback. Add `trackStorefrontEvent(input)`, which delegates and returns `undefined`, with JSDoc. Call `this.storefrontEventTracker.dispose()` in `destroy()`. |
| `src/types/index.d.ts` | modified | `VisitMode`, `OfferFormat`, `StorefrontEventName`, `TrackStorefrontEventInput`, `StorefrontEventErrorCode`, `StorefrontEventErrorPayload`, `StorefrontEventsOptions`; `ServiceConfig.storefrontEvents?`; `trackStorefrontEvent(input: TrackStorefrontEventInput): void`; `subscribeBackInStock` input gains `visitMode?` and `offerFormat?`. These match `webchat-react` `src/types/storefrontEvents.ts` at `0db9645`. |
| `README.md`, `CHANGELOG.md` | modified | Document the method, option, event and subscribe fields, and the `1.23.0` entry under *Added*. |

### Flow

**`trackStorefrontEvent` (main case)**

1. `webchat-react`'s visit tracker calls `service.trackStorefrontEvent({ name: 'back_in_stock_offer_shown', attributes: { visitMode: 'without_shopping_assistant', offerFormat: 'pill' } })`. Since the widget calls it from a `useEffect`, the paint is already done.
2. `WeniWebchatService.trackStorefrontEvent` delegates to `StorefrontEventTracker.track` and returns `undefined`. Everything inside `track` runs in a `try` block, so no input shape, getter or environment gap can throw to the caller.
3. Synchronously, `parseTrackStorefrontEventInput` validates against the registry, and `buildStorefrontEventRequest` snapshots the event with `event_id = generateUUID()`. Validating and copying before returning means a later mutation of the caller's object cannot change what is sent.
4. On a microtask, `StorefrontEventsClient.post(eventsPath, body)` issues `fetch(eventsPath, { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', keepalive: true, body, signal })`. The browser attaches the store's `vtex_session` cookie, and `agentic-cx` authorizes the request with it.
5. `2xx`, including `202 { accepted: false, reason: 'feature_inactive' }`, means success. Nothing is emitted, and the promise settles internally.
6. `429`, `5xx`, a network rejection, or the 5 s abort: the client waits 500 ms and re-sends the same serialized body, with the same `event_id`, once.
7. Retries exhausted, or any other `4xx` (`400`, `401`, `403`, `404`, `413`): the tracker emits `storefrontEvent:error` with `{ code: 'HTTP' | 'NETWORK' | 'TIMEOUT', eventName, status?, attempt }`, and the event is dropped. The internal promise always ends in a handled state, so no unhandled rejection can occur.

**Invalid input**: `parseTrackStorefrontEventInput` returns `null`, and nothing is sent. On a microtask, the tracker emits `storefrontEvent:error` with `{ code: 'VALIDATION', eventName, attempt: 1 }`, where `eventName` is `input.name` when it is a string and `''` otherwise.

**`subscribeBackInStock` with measurement fields**: `BackInStockSubscription.subscribe` is unchanged. `buildBackInStockRequest` appends `visit_mode` and `offer_format` when they are valid, and omits them otherwise. Contact validation, the `sku_id:phone` in-flight dedup, `BackInStockClient` (10 s, 2 retries), the result and `backInStock:*` are untouched. An invalid or missing measurement field therefore cannot refuse, delay or change a subscription.

**`destroy()`**: `StorefrontEventTracker.dispose()` clears pending retry and timeout timers, and later `track` calls become no-ops. A `keepalive` request already in flight is left to the browser, because that is the point of `keepalive`, but its outcome is no longer emitted.

### Rejected Alternatives

- **Reuse `BackInStockClient` for the events route**: rejected. It throws `BackInStockError` (which carries `skuId`), reads `accepted` from the body, has no `keepalive`, and is awaited by the caller. Generalizing it would couple two contracts owned by different architecture documents, whose retry policies already differ (2 retries in 10 s vs 1 retry in 5 s). The four-line retriable-status predicate is incidental duplication, which XVII allows to stay local.
- **Batch or queue events and flush on `pagehide`**: rejected. The widget emits at most two events per visit, so batching saves nothing. It would add a queue, a flush timer and unload handling, and could lose events that a direct `keepalive` request would have delivered.
- **`navigator.sendBeacon`**: rejected. It cannot set `Content-Type: application/json` without a CORS-safelisted fallback, exposes no status (so no `429`/`5xx` retry and no `HTTP` error code), and cannot be aborted on timeout.
- **Send the events over the WebSocket**: rejected by the architecture. In the mode without Shopping Assistant the widget never opens the socket.
- **Dedup identical `trackStorefrontEvent` calls in the library**: rejected. It would need visit state, which the contract assigns to the widget (FR-032, FR-033). Retry safety comes from the server-side `event_id` dedup.
- **Forward invalid `visitMode` / `offerFormat` values on subscribe as received**: rejected. The outcome on the server is the same (`retail-setup` turns them into `unknown`), but arbitrary caller strings would leave the browser on a closed-privacy path.
- **Reject or throw on invalid measurement fields in `subscribeBackInStock`**: rejected by the contract. Measurement must never refuse a subscription.

## Contracts

| Interface | Change | Version impact | Backward compatible |
|-----------|--------|----------------|---------------------|
| `WeniWebchatService.trackStorefrontEvent(input: TrackStorefrontEventInput): void` | added (architecture contract `webchat-service-storefront-events` 1.0.0, `TrackStorefrontEventInput`) | minor | yes, new method |
| Initialization option `storefrontEvents?: { eventsPath?, timeoutMs?, maxRetries?, retryBaseDelayMs? }` | added, defaults `'/_v/private/storefront-events'`, `5000`, `1`, `500` (contract `StorefrontEventsOptions`) | minor | yes. It is optional, and existing configs behave identically. An invalid value throws in the constructor, exactly as `backInStock` does today. |
| Emitted event `storefrontEvent:error` (`SERVICE_EVENTS.STOREFRONT_EVENT_ERROR`), payload `{ code: 'VALIDATION' \| 'HTTP' \| 'NETWORK' \| 'TIMEOUT', eventName: string, status?: number, attempt: number }` | added (contract `StorefrontEventErrorPayload`, closed) | minor | yes, new event name |
| `subscribeBackInStock(input)` input `visitMode?: VisitMode`, `offerFormat?: OfferFormat` | added (contract `SubscribeBackInStockInputDelta`) | minor | yes. Omitting them produces the exact `1.22.0` body. The result and the `backInStock:*` events do not change. |
| Outbound `POST /_v/private/availability-notify/subscribe` body | adds optional `visit_mode` and `offer_format` when valid (`openapi.agentic-cx.yaml` 1.1.0 delta) | minor | yes. `agentic-cx` 1.1.0 forwards them, and the existing fields are unchanged. |
| Outbound `POST /_v/private/storefront-events` | new consumed route, `StorefrontEventBatch` with exactly one event per request (`openapi.agentic-cx.yaml` 1.1.0) | minor | yes, new call |
| `src/types/index.d.ts` | adds the types listed in Components Affected | minor | yes, additive only |

Package version: `1.22.0` → `1.23.0`, published through the tag-driven `npm-publish.yaml`, with `CHANGELOG.md` updated in the same PR. No browser storage key is added or changed.

**Consumers affected**:

- `webchat-react` ([#181](https://github.com/weni-ai/webchat-react/pull/181)): its follow-up PR moves the peer to `1.23.0`. It needs no code change, because its types (`src/types/storefrontEvents.ts`) and its mock (`test/__mocks__/@weni/webchat-service.js`: `trackStorefrontEvent = jest.fn()`, `storefrontEvent:error` through `emit`) already match this contract.
- Other integrators: unaffected unless they call the new method, set the new option, or pass the new subscribe fields. They are notified through `CHANGELOG.md` and the README.

## Non-Functional Requirements

### Peak Load

The peak window is the seasonal retail peak (Black Friday week) on stores with Back in stock enabled, concentrated on unavailable PDPs. Per browser tab at that peak:

- At most 2 `trackStorefrontEvent` calls per visit to an unavailable PDP (one `back_in_stock_offer_shown`, one `back_in_stock_panel_opened`), which the widget guarantees. That is at most 4 HTTP requests per visit with the single retry, each with a body of about 200 bytes. This is far below the browser's 64 KB in-flight `keepalive` quota.
- In-flight state is bounded by those calls: at most 2 pending requests and 2 timers each (timeout and retry delay), with nothing queued or stored. The per-call CPU cost is a constant-size validation and one `JSON.stringify`.
- The aggregate request peak across stores is unknown (architecture Risk "Pico desconhecido", owner Paulo Bernardo). It lands on `agentic-cx` and `retail-setup`, whose engineering specs declare it. This library owns no server capacity.

### Observability

- **Channel**: `storefrontEvent:error` is the single diagnostic channel for this feature. `webchat-react` records it in its debug log as `back_in_stock_track_error`. The library writes no `console` output for storefront events. Every drop is already surfaced as a structured event, and the most likely failures during rollout (`404` before `agentic-cx` ships, `401` for a shopper without a `vtex_session`) would otherwise print on every storefront page.
- **Payload**: `{ code, eventName, status?, attempt }`. `code` separates permanent failures (`VALIDATION`, any non-`429` `4xx` under `HTTP`) from transient ones exhausted after retry (`NETWORK`, `TIMEOUT`, `429`/`5xx` under `HTTP`). `attempt` is the attempt that produced the drop (1 or 2).
- **Correlation**: `eventName` plus `attempt` on the client. `X-Request-ID` is generated by `agentic-cx` per request and logged there and in `retail-setup` (architecture *Correlation ID*). The closed contract payload does not carry `event_id` or `X-Request-ID`; see Constitution Alignment (VIII).
- **Never in the payload**: shopper name, phone, SKU, page URL, visit identifier, session ID or token, cookie, or response body.

### Failure Handling

| Failure | Detection | Retried | Result |
|---------|-----------|---------|--------|
| Input breaks schema 1.0.0 (not an object, unknown or server-only name such as `back_in_stock_subscription_created`, out-of-list attribute, extra key) | `parseTrackStorefrontEventInput` → `null` | no (permanent) | Nothing sent; `VALIDATION`, `attempt: 1` |
| `fetch` rejects (offline, DNS, CORS, `fetch` unavailable) | rejection that is not an abort | yes, once | After the retry fails: `NETWORK`, `attempt: 2` |
| No response within `timeoutMs` (5 s) | `AbortController` abort | yes, once | `TIMEOUT`, `attempt: 2` |
| `429` or `5xx` (including `503` when `agentic-cx` could not forward to `retail-setup`) | status | yes, once | `HTTP` with `status`, `attempt: 2` |
| `400`, `401`, `403`, `404`, `413`, or any other non-`2xx` | status | no (permanent) | `HTTP` with `status`, `attempt: 1` |
| `202 { accepted: false }` (agent inactive) | `2xx` | — | Success; nothing emitted (a deliberate server-side drop) |
| Page unloads mid-flight | — | — | The first attempt continues under `keepalive`. A pending retry dies with the page, and the event is lost (accepted) |
| `destroy()` mid-flight | `dispose()` | — | Timers cleared, no retry, no emission |

- **Bounds**: at most `maxRetries + 1` = 2 attempts. The retry delay is `retryBaseDelayMs * 2^(attempt-1)`, which is 500 ms. The worst case before a drop is 5 s + 0.5 s + 5 s = 10.5 s, all of it off the caller's path. `maxRetries` is capped at 1 by the validator, as the contract requires.
- **Idempotency**: the retry re-sends the exact serialized body, so it carries the same `event_id`, and `retail-setup` drops the repeat for 24 h. Two separate `trackStorefrontEvent` calls are two events with different `event_id`s; the widget's per-visit rules prevent duplicates.
- **Caller isolation**: `trackStorefrontEvent` performs no `await`, so its cost is one validation, one object copy and one microtask schedule. Delivery and every emission run after it returns, so a slow network or a throwing `storefrontEvent:error` listener cannot reach the caller's stack. A throwing listener surfaces as an ordinary uncaught error in the browser instead of being swallowed. Subscribe, chat, WebSocket connect and page load share no code path, state or timer with it.
- **Subscribe**: measurement fields only change the body builder. A missing or invalid value is omitted and never becomes a `VALIDATION` failure.

### Security and Authorization

- **Trust boundary (in)**: `trackStorefrontEvent` input and the two subscribe fields come from the host page, which is untrusted (XX). They are validated in `registry.ts` against closed lists before they are serialized. Extra keys cause rejection rather than being stripped, so a caller bug that adds `skuId`, a URL or contact data never leaves the browser.
- **Trust boundary (out)**: the wire event carries only `event_id`, `event_name`, `visit_mode` and `offer_format` (architecture *Privacy*, FR-035). No SKU, URL, visit ID, session ID, name or phone is sent. `event_id` is random per event and links to nothing else.
- **Server-side authorization**: `agentic-cx` validates the `vtex_session` cookie on every request (`validateStorefrontSession`: `401` without a session, `403` for another account) and takes the tenant from `ctx.vtex.account`, never from the body. The library sends no account and no token; it relies on `credentials: 'same-origin'`.
- **Secrets**: none. No credential is imported, configured at build time or logged (VII, XX).

## Test Strategy

| Success / acceptance criterion | How this repository proves it |
|--------------------------------|-------------------------------|
| SC-001 (subscription rate = created subscriptions ÷ offer appearances, by the FR-032/FR-034 rule; validates FR-035) | The rate is computed from the datalake. This repository proves the transport of its denominator inputs and of the subscribe attributes. **`tests/service.storefrontEvents.test.ts`** (real facade, real tracker, client and builders, with `global.fetch` stubbed) proves: each of the four closed `name × offerFormat` examples of schema 1.0.0, in both `visitMode`s, results in exactly one `fetch` to `/_v/private/storefront-events` with `keepalive: true`, `credentials: 'same-origin'`, and a body deep-equal to `{ events: [{ event_id: <uuid v4>, event_name, attributes: { visit_mode, offer_format } }] }`, with no other key (FR-035). One call produces one event; the library adds or drops none. `subscribeBackInStock` with valid `visitMode`/`offerFormat` sends `visit_mode`/`offer_format` alongside the unchanged `1.22.0` fields; without them, or with invalid values, it sends the exact `1.22.0` body and still resolves `{ accepted: true }`. |
| SC-002 (QA script: pill timing and pages without the offer) | Not owned here. It is UI behavior proved by the `webchat-react` QA script. This library adds no work to the widget's render path (see Caller isolation). |

**Flow coverage**:

- Full delivery: `trackStorefrontEvent` → validation → `event_id` → snake_case body → `fetch` → `202`, with no `storefrontEvent:error`; `202 { accepted: false }` is treated as success.
- Retry: `503` then `202` gives two `fetch` calls with an identical body (same `event_id`) and no error. Timeout (fake timers past 5 s) then `202` behaves the same.
- Caller isolation: `trackStorefrontEvent` returns `undefined`, and `fetch` has not been called before the microtask queue is flushed.
- Defaults vs options: no `storefrontEvents` config uses `/_v/private/storefront-events`, 5000 ms and 1 retry. `{ maxRetries: 0 }` sends once and drops. A custom `eventsPath` is honored.
- Subscribe with measurement fields through the facade, alongside the unchanged back-in-stock flows in `tests/service.backInStock.test.ts`, which must stay green unmodified.
- Unit tests: `src/modules/storefrontEvents/tests/registry.test.ts` (every accept/reject case of schema 1.0.0); `src/utils/tests/storefrontEventRequestBuilder.test.ts`; `src/utils/tests/backInStockRequestBuilder.test.ts` (measurement-field inclusion and omission only); `src/network/tests/StorefrontEventsClient.test.ts` (status classification, attempt counting, delay, timer cleanup on `dispose`).

**Failure paths covered**:

- `VALIDATION` with nothing sent, for: `null`, `undefined`, a string, a missing `attributes`, unknown `name`, `back_in_stock_subscription_created`, `visitMode: 'unknown'`, `offerFormat: 'banner'`, an extra `attributes.skuId`, and an extra top-level `sessionId`. Each emits `{ code: 'VALIDATION', eventName, attempt: 1 }`, and none throws.
- `HTTP` without retry for `400`, `401`, `403`, `404` and `413` (`attempt: 1`, `status` set). `HTTP` after retry for `429` and `503` (`attempt: 2`). `NETWORK` after two rejections. `TIMEOUT` after two aborts.
- `fetch` undefined: `NETWORK`, no throw.
- `destroy()` during the retry delay: no second `fetch`, no emission, no pending timers (`jest.getTimerCount() === 0`).
- No unhandled rejection in any path (asserted through a `process.on('unhandledRejection')` spy in the suite).
- Privacy assertion: in every failure case, the emitted payload has exactly the keys `code`, `eventName`, `attempt` and, for `HTTP` only, `status`.

**Stubbed at the boundary**: `global.fetch` (resolving `{ status }` objects or rejecting; an abort is simulated by honoring `init.signal`), Jest fake timers for the 5 s timeout and 500 ms delay, and `crypto.randomUUID` where a deterministic `event_id` is asserted. The validator, builders, tracker and client are always the real implementations (XIX).

## Rollout and Rollback

Following the architecture Delivery Sequence:

1. `retail-setup` (step 1) and `agentic-cx` 1.1.0 (step 2) deploy first. This library can be merged before them, since every event would be dropped with `HTTP 404` and nothing else would be affected, but it should be published once step 2 is live.
2. **This repository (step 3)**: merge with `CHANGELOG.md` (`1.23.0`, *Added*), README and types; then `npm version minor -m "chore: release %s"` and push the tag so `npm-publish.yaml` publishes `@weni/webchat-service@1.23.0` to `latest`.
3. `webchat-react` (step 4) bumps the peer to `1.23.0` and ships the bubble instrumentation. The 30-day SC-001 baseline starts when that reaches every store, so this release is on the critical path of the pill release date (architecture Risk "A base de 30 dias").
4. `webchat-react` (step 5) ships the pill with `offerFormat: 'pill'`. No change is needed here.

There is no feature flag (`BD-008`). Configuration is only the optional `storefrontEvents` override.

**Rollback**:

- Consumers can pin back to `1.22.0` at any time. The widget's `typeof` guard turns tracking into a no-op, and `1.22.0` ignores the extra subscribe fields, so subscriptions are unaffected. Only the measurement days are lost.
- This release persists nothing (no storage key, no schema), so both directions of the version change are safe.
- If `agentic-cx` rolls back its route, this release receives `404`, does not retry, and drops with `storefrontEvent:error`; subscribe keeps working.

## Constitution Alignment

| Principle | How this spec complies | Exception + justification |
|-----------|------------------------|---------------------------|
| I. Version Control and Review | PR to `main`, one approval, green `unit-tests.yaml` (coverage gate) and lint. | none |
| II. Specification Traceability | Opens with the inheritance section in the exact format. It pins the Product Spec and the architecture doc by immutable commit and names the `webchat-react → webchat-service → agentic-cx` slice. | **Departure**: II requires the Product Spec to be *tagged* before this spec is created, and it is not: it is `Draft`, `012-*` tags do not exist, and arch-v1 is untagged. Justification: both commits are immutable and on `main`; the architecture doc records this webchat-service row as approved and itself pins the Product Spec by commit; the consumer (`webchat-react` #181) already codes against these exact commits. **Obligation**: when the tags are created, update `Pinned version` and `Architecture doc` to them; if their content differs from these commits, apply III. |
| III. No Silent Divergence | Every behavior traces to schema 1.0.0, `openapi.agentic-cx.yaml` 1.1.0 or the architecture conventions. Divergences: none. | none |
| IV. Versioned Public Contracts | The new method, option, event and subscribe fields are all additive. MINOR `1.23.0`. | none |
| V. Release & Changelog | `CHANGELOG.md` *Added* in the same PR; tag-driven publish; consumer follow-up (peer bump in `webchat-react`) stated in Rollout. | none |
| VI. Commit Messages | Conventional, atomic, ≤ 50 characters; release via `npm version minor -m "chore: release %s"`. | none |
| VII. Security & Secrets | No secrets, no new runtime dependency; cookie-based auth handled by the browser. | none |
| VIII. Observability | Every failure is surfaced through `storefrontEvent:error` with structured context (`code`, `eventName`, `status`, `attempt`); nothing is swallowed; no personal data. | (a) No `console.warn` on drop. VIII limits but does not require console output; the event already carries the structured context, and warning on expected rollout failures (`404`, `401`) would print on every storefront. (b) The payload omits `event_id` and `X-Request-ID`, although VIII asks for the protocol's correlation identifiers. The inherited contract closes the payload (`additionalProperties: false`), and adding a field would diverge from it. `X-Request-ID` is server-generated and joined server-side between `agentic-cx` and `retail-setup`. |
| IX. Code as Documentation | English; JSDoc on `trackStorefrontEvent` and the new exported functions. Why-comments only for non-obvious constraints (why `keepalive`, why a microtask, why the body is not read). | none |
| X. Type Safety | All four new modules and all new tests are strict TypeScript without `any`; `src/types/index.d.ts` is updated in the same PR; `npm run typecheck` passes. | none |
| XI. Single Responsibility | Validation, wire building, transport and orchestration are in four focused files, each well under 350 lines. | `src/index.js` (1470 lines) only gains option resolution, one delegating method and one `dispose()` call. |
| XII. Naming Conventions | `StorefrontEventTracker.ts` and `StorefrontEventsClient.ts` are PascalCase single-class files; `registry.ts` and `storefrontEventRequestBuilder.ts` are lowercase multi-export modules; the event name follows `domain:action`. | none |
| XIII. Module & Public API Architecture | The facade delegates; domain code lives in `modules/storefrontEvents/`, transport in `network/` and the wire builder in `utils/`. | none |
| XIV. WebSocket Contract & Data Boundaries | HTTP lives in `src/network/StorefrontEventsClient.ts`; snake_case only in the two outbound builders; input validated at the boundary; explicit timeout and retry; defaults in `DEFAULTS`; transport errors never surface as exceptions. | none |
| XV. State Management & Async Correctness | No shared state; module-local in-flight timers only; every async path ends in a handled state. | No in-library dedup of repeated `trackStorefrontEvent` calls. The contract assigns the per-visit rules to the widget, and the server dedups retries by `event_id`. |
| XVI. Resilience & Error Handling | Permanent errors (`VALIDATION`, `4xx`) and retriable ones (`NETWORK`, `TIMEOUT`, `429`, `5xx`) are distinguished; retry is configurable through `storefrontEvents` with documented defaults; failure modes are tabled above. | none |
| XVII. Proportional Design | No queue, no batching, no shared retry abstraction; one registry as the single source for the closed lists, used by both the tracker and the subscribe builder. | The retriable-status predicate is duplicated locally from `BackInStockClient` (incidental duplication; see Rejected Alternatives). |
| XVIII. Contained Changes | `BackInStockSubscription`, `BackInStockClient`, the offer and contact modules are untouched. The `validators.js` extraction of `validateBackInStockOptions` is behavior-neutral and required to add the second block. | none |
| XIX. Verification Integrity | Tests stub only `fetch`, timers and `crypto`; the validator, builders, tracker and client are always real. | none |
| XX. Client Trust Boundary | Host-page input is validated against closed lists; no personal data in events, URLs or storage; the server is the authority. | none |
| Testing | Module tests colocated under `src/<area>/tests/`; behavior assertions on `fetch` calls, emitted payloads and return values; coverage ≥ 80 % on changed modules. | The facade flow test lives in `tests/service.storefrontEvents.test.ts`, next to `tests/service.backInStock.test.ts`. The facade is `src/index.js`, which has no area folder and no type declarations visible to `tsc`; under `src/` the test fails `npm run typecheck` (TS7016), while `tests/` is excluded by `tsconfig.json`. `tests/service.backInStock.test.ts` stays in place (TODO(TEST_COLOCATION)), since the back-in-stock modules are not substantially changed. |
| Performance | No new dependency; constant-size work per call; timers released on `destroy()`. | none |

## Implementation Decisions

- **Implement the `storefrontEvents` init option, with the widget passing nothing**: the architecture contract defines `StorefrontEventsOptions`, and XVI requires the retry strategy to be configurable with documented defaults. `webchat-react`'s spec (017, Contracts) states "no new flag… the service's `storefrontEvents` defaults are used". The option therefore exists here, and no consumer has to set it.
- **One event per HTTP request**: the route accepts 1 to 20 events, but the widget emits at most two per visit at different moments. Batching would mean waiting, and waiting conflicts with "never delays" and with unload.
- **Synchronous validation and snapshot, asynchronous everything else**: copying the input before returning removes any mutation race, and deferring `fetch` and every `emit` to a microtask keeps the caller's cost constant and its stack free of listener code.
- **Strict rejection of extra keys instead of stripping**: the contract defines `VALIDATION` as "the input breaks this schema (nothing is sent)", and rejecting makes a privacy-leaking caller bug visible through `storefrontEvent:error` instead of hiding it.
- **`eventName` in a `VALIDATION` payload echoes `input.name` when it is a string**: the value never leaves the page, since it only returns to the same caller that passed it, and it is what the widget needs to log.
- **Do not read the `2xx` body**: the contract says the widget ignores it, and `202 { accepted: false }` is a deliberate server-side drop, not a failure. Skipping `response.json()` also avoids keeping the `keepalive` request open.
- **Invalid subscribe measurement values are omitted, not forwarded**: the server outcome is the same (`unknown`), and arbitrary strings stay in the browser.
- **No `console` output for storefront events**: see Observability and Constitution Alignment VIII.
- **`maxRetries` capped at 1 by `validateConfig`**: schema 1.0.0 sets `maximum: 1`. A larger value throws in the constructor, consistent with how `backInStock` validates its options.
- **Unknown keys inside `storefrontEvents` are ignored**: this matches how `backInStock` options behave today, so a future option added by a newer widget does not crash an older library.

## Divergences

none
