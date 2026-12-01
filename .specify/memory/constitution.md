<!--
  SYNC IMPACT REPORT
  ==================
  Version change: 2.1.0 → 2.2.0 (MINOR: re-sync with the engineering and
  frontend base constitutions, which add four principles and expand several
  existing ones; no principle is removed or weakened, and principles I–XVI
  keep their numbers so existing specs that cite them stay valid)

  Added principles (appended, not renumbered):
    - XVII. Proportional Design (root) → absorbs the base intent of the
      Defensive Programming and Maintainability quality sections, which
      remain as project instantiations of XVII
    - XVIII. Contained Changes (root)
    - XIX. Verification Integrity (root)
    - XX. Client Trust Boundary (frontend)
  Modified principles:
    - VIII. Observability → errors MUST NOT be silently swallowed; caught
      failures are handled as expected control flow or recorded with
      structured context
    - IX. Code as Documentation → comments MUST explain why and MUST NOT
      restate what; dead branches and commented-out code forbidden
    - X. Type Safety → transitional "first new file adds the TS toolchain"
      clause removed (fulfilled in 1.21.0); the toolchain MUST stay
      TypeScript-capable and `npm run typecheck` MUST pass
    - XIV. WebSocket Contract & Data Boundaries → names the HTTP adapter
      (`src/network/BackInStockClient.ts`) and the outbound builders
    - XV. State Management & Async Correctness → superseded or concurrent
      requests MUST be cancelled or ignored so stale responses cannot
      overwrite newer state
  Modified sections:
    - Testing → behavior-focused assertions on emitted events, async
      states, and normalized payloads; hermetic suite per XIX
    - Performance → runtime dependencies updated (`eventemitter3`,
      `libphonenumber-js`); bounded collections; listener and timer cleanup
      on `destroy()` and disconnect
    - Defensive Programming, Maintainability → reframed as project
      instantiations of XVII
    - Delivery Workflow → Constitution Check covers XVII–XX
  Added sections: None
  Removed sections: None

  Previous amendments: 2.1.0 (2026-10-27) added the engineering-origin path
  to II/III; 2.0.0 (2026-10-01) adopted the VTEX CX engineering + frontend
  base constitutions and renumbered I–XVI.

  Project exceptions (approved by maintainer on 2026-10-01, still valid):
    - XII. Naming Conventions: files exporting a single class keep
      PascalCase file names.
    - Testing: new tests colocated under src/<area>/tests/ (instead of
      `__tests__/`); the legacy top-level tests/ directory migrates
      incrementally.
  Exception retired:
    - X. Type Safety transitional toolchain clause: Babel
      `@babel/preset-typescript`, Rollup `.ts` extensions, Jest `.ts`
      matching/coverage, and the `typescript-eslint` parser are in place.

  Templates requiring updates:
    - .specify/templates/plan-template.md ✅ Constitution Check present
    - .specify/presets/vtex-cx-engineering/templates/spec-template.md ✅
      provides both opening sections ("Inheritance from Product Spec" /
      "Origin Without Product Spec")
    - .specify/presets/vtex-cx-engineering/templates/plan-additions.md ✅
      no principle-specific references
    - .specify/templates/tasks-template.md ✅ phased structure compatible
    - .specify/extensions/vtex-cx-review ✅ reads "Domains:" below

  Follow-up TODOs:
    - TODO(BRANCH_PROTECTION): confirm GitHub branch protection on the main
      branch requires one approval and green CI (not verifiable from repo).
    - TODO(PR_CI_LINT): linting-on-push.yaml runs on push only; add a
      pull_request trigger so lint is a required PR check.
    - TODO(DEPENDENCY_AUDIT): no vulnerability scan in CI (e.g. npm audit
      or Dependabot); add one to satisfy VII.
    - TODO(CI_TYPECHECK): Babel strips types without checking them and no
      workflow runs `npm run typecheck`, so `strict` is not enforced in CI;
      tsconfig.json also excludes tests/, leaving .ts tests unchecked. Add
      a typecheck step to satisfy X and XIX.
    - TODO(CHANGELOG_BACKFILL): CHANGELOG.md jumps from 1.10.3 to 1.18.0
      and lacks the tagged 1.19.2 release; backfill 1.11.0–1.17.2 and add
      the 1.19.2 entry.
    - TODO(RELEASE_COMMITS): release commits are still bare versions
      ("1.21.0", "1.22.0"); standardize on
      `npm version <bump> -m "chore: release %s"`.
    - TODO(SPEC_001_ORIGIN): specs/001-pdp-starters-bridge/spec.md opens
      with neither the "Inheritance from Product Spec" nor the "Origin
      Without Product Spec" section; the maintainer must decide which path
      applies (its input references the get_pdp_starters architecture).
    - TODO(SPEC_003_DOMAIN_LABEL): specs/003-back-in-stock-to-service/spec.md
      declares "frontend-platform" in its **Repository** line, but this
      repository is a headless library under the frontend domain; the
      review extension would load the CX Platform lens for it. Correct the
      label to "frontend".
    - TODO(TEST_COLOCATION): the back-in-stock tests added in 1.21.0
      (tests/backInStock.*.test.ts, tests/service.backInStock.test.ts) live
      in the legacy top-level tests/ directory; move them next to
      src/modules/backInStock/ and src/network/.
    - TODO(SNAKE_CASE_PAYLOADS): emitted message payloads expose
      snake_case fields (e.g. product_items); normalizing them is a breaking
      change and needs a deprecation path per IV.
    - TODO(CONSOLE_LOGGING): StorageManager logs free-text console.error /
      console.warn; migrate to structured context per VIII.

  Provenance:
    - Source: weni-ai/vtex-cx-engineering-constitutions (main @ 963ed7a)
    - Speckit preset/extension release: 1.2.0
    - Bases: base-constitution.md, frontend/base-constitution.md
    - Domains: frontend
    - Domain note: frontend-platform was evaluated and not applied; it
      targets CX Platform microfrontends and host applications, while this
      package is a framework-agnostic headless library with no Unnnic UI.
    - Precedence: root > frontend > project layer
-->

# Weni WebChat Service Constitution

## Core Principles

### I. Version Control and Review

All code MUST enter the main branch through a pull request. A merge MUST
require at least one approved review and a green CI run (`unit-tests.yaml`
with the coverage gate, and `linting-on-push.yaml`). Direct pushes to the
main branch MUST be blocked via GitHub branch protection.

**Rationale:** the policy is only real when enforced by the platform, not by
trust. Peer review and a protected main branch keep history auditable and
prevent unreviewed changes from reaching the published NPM package.

### II. Specification Traceability

An engineering spec under `specs/<feature>/` either derives from a product
spec or originates in engineering (e.g. a hotfix, bug fix, or technical
debt). Both are regular paths; neither requires a justification, and either
MAY follow the full or the lite cycle.

When the change has a product spec, the engineering spec MUST derive from
exactly one approved product spec and MUST reference it through an
immutable, pinned version (commit or tag); a mutable URL or ID alone MUST NOT
be used. The product spec MUST exist and be tagged before its engineering
spec is created. An engineering spec MUST NOT redefine the "what" it
inherits: problem, scope, success criteria, and binding decisions belong to
the product spec. A technical architecture document SHOULD be produced for
non-trivial features; when it exists it MUST be linked from the engineering
spec, pinned by commit/tag, but its absence MUST NOT block the engineering
spec.

An engineering spec derived from a product spec MUST open with an
inheritance section in exactly this format:

```
## Inheritance from Product Spec
- Product Spec: <title> — <URL>
- Pinned version: <commit/tag>
- Architecture doc: <none | URL + commit/tag>
- Inherited binding decisions: <short list>
- Scope of this spec: <slice implemented by this repo>
- Divergences: <none | link to amendment>
```

For this repository, "Scope of this spec" MUST state which slice of the
cross-repo flow (e.g. webchat-react ↔ webchat-service ↔ weni-webchat-socket)
the library implements.

An engineering spec without a product spec states its own "what" and MUST
open with an origin section in exactly this format:

```
## Origin Without Product Spec
- Product Spec: none
- Problem: <what is wrong or missing, in one or two sentences>
- Acceptance criteria: <observable outcomes that prove the change is done>
```

**Rationale:** traceability from intent to technical execution keeps
decisions auditable and lets any change be traced back to the need that
justified it. For product-driven changes, pinning the version guarantees
every repository in the flow implements the same version of the feature; for
engineering-driven changes, the spec's problem and acceptance criteria are
what the change is verified against. A fixed opening format for each path
keeps the origin machine-checkable across repositories.

### III. No Silent Divergence

When a technical need contradicts something inherited from the product spec —
scope, success criteria, or a binding decision — the divergence MUST NOT be
implemented silently in code. It MUST be raised as an amendment in the product
repository and recorded in the `Divergences` field of the engineering spec's
inheritance section, linking to that amendment. Once the amendment is approved
and produces a new tag, the engineering spec's `Pinned version` MUST be
updated to it. A technical difference that contradicts nothing inherited is an
implementation decision and MUST live in the engineering spec. This
principle applies only to engineering specs derived from a product spec; a
spec without one inherits nothing it could diverge from.

**Rationale:** with the product spec as single source of truth, a silent code
deviation makes intent and implementation drift apart with no audit trail.

### IV. Versioned Public Contracts

The public contract of `@weni/webchat-service` comprises: the exported API
(`src/index.js` and `src/types/index.d.ts`), initialization options and their
defaults, emitted event names and payload shapes (`SERVICE_EVENTS` in
`src/utils/constants.js`), WebSocket message formats, and browser storage
keys. Any change to it MUST be versioned following SemVer. Changes MUST be
backward compatible or ship with an announced deprecation path. Silent
breaking changes MUST NOT be introduced; a breaking change MUST trigger a
MAJOR version discussion before merge.

**Rationale:** the package is consumed by multiple Weni frontends (React, Vue,
vanilla JS); explicit versioning and deprecation give them a predictable path
to adapt without outages.

### V. Release & Changelog Maintenance

`CHANGELOG.md` MUST follow Keep a Changelog. Every user-facing change MUST
appear under the appropriate category (Added, Changed, Deprecated, Removed,
Fixed, Security) in the same pull request that introduces it. Version bumps
MUST follow SemVer and be published through the tag-driven
`npm-publish.yaml` workflow (`x.y.z` → `latest`, `x.y.z-staging*` →
`staging`).

- Release-impacting changes MUST state whether they require a new NPM
  version, a consumer update, or a coordinated rollout.
- Required follow-up in consumer applications MUST be captured in the plan,
  README, or pull request notes.
- Changes to the Node.js version, build tooling (Rollup, Babel, TypeScript),
  or runtime dependencies MUST include compatibility verification steps.

**Rationale:** a maintained changelog communicates impact to consumers and
serves as release documentation; SemVer alignment keeps upgrades predictable.

### VI. Commit Messages

Commits MUST follow Conventional Commits: `<type>: <description>`. Allowed
types: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`. The description
MUST be imperative, specific, and no longer than 50 characters. Commits MUST
be atomic: one logical change per commit. Release commits produced by
`npm version` MUST also conform (e.g. `npm version minor -m "chore: release %s"`).

**Rationale:** conventional commits enable automated changelog generation and
semantic versioning; atomic commits simplify bisecting, reverting, and review.

### VII. Security & Secrets

Secrets MUST never be committed to the repository. Library credentials and
session tokens MUST be supplied at runtime by the consumer through
initialization options, never hardcoded; CI secrets MUST come from GitHub
secrets or OIDC (as `npm-publish.yaml` does). Access MUST follow least
privilege by default. Dependencies MUST come only from the npm registry or
other trusted sources and MUST be checked for known vulnerabilities.

- Tokens and credentials MUST flow through `SessionManager` /
  `StorageManager` and MUST NOT be written to console output or events.
- Permission assumptions (microphone, camera) MUST be documented when a
  feature requires new browser API access.
- Dependencies affecting authentication, transport, or data encoding MUST be
  introduced deliberately and justified in the plan or research.

**Rationale:** the library handles session tokens, user messages, audio/video
streams, and file uploads; leaked credentials and untrusted dependencies are
among the most damaging breaches.

### VIII. Observability

Diagnostic output MUST be structured and MUST never contain secrets or
sensitive personal data (tokens, message content, media, contact data).
Errors MUST be surfaced through error events or rejected promises carrying a
structured context object (operation, connection state, message type, retry
attempt). Errors MUST carry the correlation identifiers available in the
protocol (e.g. message ID, request type) so consumer, library, and socket
server logs can be joined. Console output MUST be limited to `console.warn` /
`console.error` with a module prefix and a structured context argument.
Errors MUST NOT be silently swallowed: a caught failure MUST either be
handled explicitly as part of expected control flow (e.g. a retry decided by
`RetryStrategy`) or recorded with structured context and surfaced through an
error event or rejected promise.

**Rationale:** structured, privacy-safe telemetry makes incidents across
consumer apps diagnosable without creating new data-exposure risks, while
forbidding silent catch-all handlers prevents failures from disappearing
without a trace.

### IX. Code as Documentation

All code MUST be written in English, including identifiers, comments, and
documentation; domain terms or acronyms meaningful only in the original
language MAY remain untranslated. Code MUST prioritize clarity over brevity
or cleverness so that what happens is evident where it is written. Comments
MUST explain *why* a non-obvious decision was made — the constraint,
trade-off, or external quirk behind it (e.g. browser caveats for WebSocket,
MediaRecorder, `localStorage`) — and MUST NOT restate *what* the code
already expresses; code that needs a comment to explain what it does SHOULD
be rewritten to say it directly. Exported functions and types MUST have
JSDoc (or TSDoc) describing behavior, parameters, and return values, since
they are the published API reference for consumers. Debug code, dead
branches, and commented-out implementations MUST NOT be committed.

**Rationale:** a library debugged across diverse consumer environments needs
globally readable code; comments that capture reasoning preserve invariants
the code cannot express, whereas narrative comments and dead code drift out
of sync and mislead readers.

### X. Type Safety

All new files (source and tests) MUST be written in TypeScript. Existing
JavaScript files SHOULD only be modified for bug fixes or small changes;
substantial modifications SHOULD include migration to TypeScript. Type
definitions MUST be explicit; `any` SHOULD be avoided except when
interfacing with untyped external libraries. `strict` MUST remain enabled in
`tsconfig.json`.

- The toolchain MUST stay TypeScript-capable: Rollup (via Babel
  `@babel/preset-typescript`) MUST compile `.ts` sources into the CJS, ESM,
  and UMD bundles; Jest MUST transform and match `.ts` tests and include
  them in coverage; ESLint MUST lint `.ts` files through the
  `typescript-eslint` parser.
- Because Babel strips types without checking them, `npm run typecheck`
  (`tsc --noEmit`) MUST pass before review.
- While JavaScript sources remain, `src/types/index.d.ts` MUST be updated in
  the same pull request as any public API change.

**Rationale:** static typing catches errors at compile time and documents the
public contract inline; gradual migration allows adoption without blocking
delivery, and an explicit type check keeps `strict` meaningful when the
bundler only strips types.

### XI. Single Responsibility

Each file SHOULD contain no more than 350 lines of code; production modules
in `src/` exceeding 500 lines MUST be justified in the plan or refactored.
Each function MUST have only one responsibility. Complex conditionals MUST be
abstracted into descriptive boolean variables. When UI templates exist,
template logic MUST be extracted to computed properties or methods.
`src/index.js`, `src/core/WebSocketManager.js`, and
`src/core/MessageProcessor.js` already exceed these limits; changes to them
SHOULD extract new responsibilities into focused modules instead of growing
them.

**Rationale:** small, focused units are easier to test, review, and refactor;
large multi-purpose files hide bugs.

### XII. Naming Conventions

Variables and functions MUST use `camelCase`. Classes and components MUST use
`PascalCase`. Directory names MUST be lowercase. File names MUST be
lowercase, with one exception: a file whose primary export is a single class
MUST be named after that class in `PascalCase` (e.g. `SessionManager.js`,
`RetryStrategy.js`). Module-level constant maps MAY use `UPPER_SNAKE_CASE` as
established in `src/utils/constants.js`. Abbreviations MUST be avoided unless
universally understood; clarity MUST take precedence over conciseness.

**Rationale:** consistent naming reduces cognitive load and keeps the codebase
searchable. The class-file exception matches the established structure of
`src/core`, `src/modules`, and `src/network`, where renaming would add churn
without benefit.

### XIII. Module & Public API Architecture

The library is a headless service: `src/index.js` is a facade that MUST
delegate non-trivial logic to focused modules grouped by concern (`core/`,
`modules/`, `network/`, `utils/`, `types/`). Modules MUST be named
descriptively for their purpose. Initialization options and method
parameters MUST have descriptive names (e.g. `sessionToken`, not `tk`).
Callback options supplied by consumers MUST be prefixed with `on`. Methods
that react to events or update state SHOULD be prefixed with `handle` (e.g.
`handleDisconnect`). State variables MUST clearly reflect what they represent
(e.g. `isConnected`, `isRecordingAudio`).

Exception: emitted event names follow the `domain:action` pattern declared in
`SERVICE_EVENTS` (e.g. `message:received`) instead of an `on` prefix,
because they are part of the published contract (IV) and the `on` prefix is
the consumer-side listener convention.

**Rationale:** a predictable module structure keeps the codebase navigable;
clear naming of options, handlers, and state makes the integration surface
self-documenting.

### XIV. WebSocket Contract & Data Boundaries

Network I/O MUST be encapsulated in dedicated transport modules
(`WebSocketManager` for the socket, `src/network/` adapters such as
`BackInStockClient` for HTTP), never in the facade or utilities. Message
behavior MUST be deterministic from the incoming payload, configuration,
and documented defaults.

- Incoming messages MUST be validated and normalized at the boundary before
  reaching internal logic; business logic MUST live outside handler bodies
  (`MessageProcessor`, `SessionManager`, utilities).
- Internal code MUST use camelCase. Backend snake_case fields MUST be
  normalized at the adapter layer and MUST NOT leak into state, business
  logic, or emitted payloads. Outbound wire-format builders
  (`src/utils/messageBuilder.js`, `src/utils/backInStockRequestBuilder.ts`)
  MAY use the backend naming convention.
  Existing snake_case fields in emitted payloads MUST change only through
  the deprecation path in IV.
- Configuration MUST come from initialization options or documented
  defaults, never hardcoded values.
- Connection lifecycle operations (connect, disconnect, reconnect,
  ping/pong) MUST be documented with their event shapes and state
  transitions.
- Network operations MUST set explicit timeouts and retries appropriate to
  their context; transport errors MUST NOT surface as unhandled exceptions.

**Rationale:** separating transport from logic enables reuse and mocking;
normalizing at the edge decouples the library from backend implementation
details and keeps the codebase consistent.

### XV. State Management & Async Correctness

Shared runtime state MUST be managed through `StateManager`; persisted state
MUST go through `SessionManager` / `StorageManager`. State MUST NOT be
duplicated across modules. Related state SHOULD be grouped in logical
objects; module-local state SHOULD be preferred when it is not shared.

Async operations (connect, send, upload, recording, history, starters) MUST
track pending, success, and error states consistently and expose them via
promises, events, or state. Silent failures MUST NOT occur. Contradictory
states (e.g. connected and reconnecting simultaneously) MUST be prevented.
Double submissions MUST be guarded against (e.g. a second
`subscribeBackInStock` for the same SKU and phone while one is in flight).
Superseded or concurrent requests (e.g. starters for a product the shopper
already left, a history page requested before a reset) MUST be cancelled or
ignored so stale responses cannot overwrite newer state. When an optimistic
update (e.g. `message:added` before server acknowledgment) fails, state MUST
be rolled back or marked failed and the change emitted.

**Rationale:** incorrect async state and out-of-order responses are among
the most common sources of bugs and broken UX in consumers; a single source
of truth keeps data flow traceable.

### XVI. Resilience & Error Handling

Library behavior MUST be diagnosable from events, error callbacks, and
explicit failure paths.

- Error handling MUST distinguish retriable failures (disconnects, timeouts)
  from permanent validation or contract errors.
- Reconnection, retry, and backoff strategies MUST be configurable and
  documented with their defaults.
- Features affecting connection lifecycle, queueing, or persistence MUST
  document failure modes and recovery behavior.
- Exception swallowing is forbidden unless explicit recovery behavior and
  error event emission are present.

**Rationale:** the library maintains persistent connections over unstable
networks; weak error handling makes message loss and state corruption hard
to reproduce.

### XVII. Proportional Design

Every change MUST use the simplest design that satisfies the current
specification within the established architecture (XIII). Abstractions,
indirection layers, extension points, or configuration options MUST NOT be
introduced for hypothetical future needs when only a single concrete use
case exists, unless required by an architectural boundary of the project
(e.g. the transport adapters in XIV). Every decision encoded in code or
configuration — a business rule, a shared default, a protocol constant —
MUST have a single source of truth within the repository, whereas incidental
duplication MAY remain local when extracting it would create premature
coupling. Root causes MUST be fixed rather than masked with workarounds, and
redundant checks SHOULD NOT repeat invariants already enforced by types,
validators, or an upstream boundary. The Defensive Programming and
Maintainability sections under Quality Standards instantiate this principle
for this repository.

**Rationale:** speculative abstractions, pass-through wrappers, and
redundant defensive checks add cognitive and maintenance cost without
solving a real problem today. A single source of truth per decision prevents
behavioral drift, and waiting for concrete use cases before abstracting
keeps coupling low.

### XVIII. Contained Changes

A change MUST be limited to the context it was asked to address.
Refactoring, renaming, reformatting (including Prettier rewrites of
untouched code), or behavior adjustments outside that context MUST NOT ride
along; each belongs to its own change. This principle governs the scope of a
change as a whole; the atomic-commit rule (VI) governs how that change is
divided internally, and a change that stays within scope MAY still span
several commits. Extractions required by XI when touching an oversized
module are in scope only for the responsibility being changed.

**Rationale:** a change that reaches beyond its stated scope is a change
nobody reviewed on purpose. It hides the intended fix inside unrelated
edits, makes the diff expensive to read, and turns a revert of a published
release into a choice between losing the fix and keeping an unrelated
regression.

### XIX. Verification Integrity

Automated checks and tests MUST verify real behavior and MUST fail when the
behavior, contract, or guard they cover regresses. A test MUST NOT mock,
stub, or bypass the subject, validator, normalizer, or boundary contract it
claims to prove (e.g. a `MessageProcessor` normalization test MUST exercise
the real normalization, mocking only the WebSocket and browser APIs around
it). The Jest suite run on every change MUST be deterministic and hermetic:
WebSocket servers, HTTP endpoints, timers, and browser media and storage
APIs MUST be stubbed or faked at the boundary rather than called live.
Suites that intentionally exercise real dependencies (integration,
end-to-end, contract against `weni-webchat-socket`) MAY reach them only when
labeled as such, run in a dedicated stage separate from the per-change
suite, and never target production resources. Failing checks, ESLint rules,
type checks, or the coverage gate MUST NOT be silenced or skipped (e.g.
`eslint-disable`, `@ts-ignore`, `test.skip`, lowering `COVERAGE_THRESHOLD`)
without an explicit justification in the code and the pull request.

**Rationale:** a green suite that mocks away the mechanism under test,
passes through regressions, or disables quality gates creates false
confidence where defects hide. Hermetic boundaries keep the suite fast and
reproducible, while a separately labeled integration stage still proves the
real wiring that stubs cannot.

### XX. Client Trust Boundary

The library executes inside host storefronts outside the organization's
control; anything it ships or holds can be inspected and tampered with.

- Client-side checks (e.g. the back-in-stock offer decision, contact
  validation) MUST be treated as user-experience affordances, never as
  authorization enforcement; the server endpoints remain the authority.
- Unauthorized or cross-tenant data MUST NOT be fetched to the client to be
  filtered in memory.
- Server secrets and private credentials MUST NOT be imported into the
  library or exposed through build-time configuration; only consumer-supplied
  runtime values (VII) are allowed.
- Untrusted or external values (message text, stream component payloads,
  CTA and media URLs) MUST NOT reach raw HTML sinks, dynamic code evaluation,
  or unvalidated `javascript:` / `data:` URLs; URLs emitted for navigation
  MUST be validated as complete `http(s)` URLs (precedent:
  `isCompleteHttpUrl` in `src/utils/streamComponents.ts`).
- Any cross-window message listener MUST validate `origin` against an
  explicit allowlist, and any redirect the library triggers MUST be limited
  to same-origin paths or an explicit allowlist.
- Session tokens and personal data (phone, name, contact data) MUST NOT be
  exposed in URLs, browser storage other than the documented keys managed by
  `StorageManager`, emitted events not documented to carry them, or console
  output.

**Rationale:** a library embedded in third-party pages inherits their attack
surface. Keeping authority on the server, validating URLs and origins, and
confining tokens and personal data to approved channels prevents XSS,
credential leakage, and open-redirect vulnerabilities in every consumer at
once.

## Quality Standards

### Testing

Every behavior change MUST be backed by automated tests before review. New
behavior MUST include tests that fail before implementation and pass
afterward; bug fixes MUST include a regression test whenever feasible.
Modules with business logic MUST have unit tests; WebSocket message flow and
connection lifecycle tests MUST exist when message contracts, external
interactions, or state management change.

- New tests MUST be colocated with the code they test in `src/<area>/tests/`
  (precedent: `src/utils/tests/helpers.test.js`). Tests in the top-level
  `tests/` directory SHOULD move next to their module when that module is
  substantially changed; shared fixtures move with them or to
  `src/<area>/tests/_helpers/`.
- Tests MUST verify consumer-observable behavior — emitted events and their
  payloads, resolved or rejected promises, async state transitions, and
  normalized boundary output — not implementation details. Tests MUST NOT
  be added solely to raise coverage. A test that would still pass after a
  regression MUST be fixed or removed (XIX).
- Tests MUST NOT hit live WebSocket servers or network; transports and
  browser APIs MUST be mocked at the boundary (XIX).
- Global coverage (statements, branches, functions, lines) MUST stay at or
  above the CI `COVERAGE_THRESHOLD` (default 80%); changed modules SHOULD
  reach 80% line and branch coverage unless the plan records an exception.
- ESLint (with Prettier), `npm run typecheck`, and Jest MUST pass locally
  before review and in CI before merge.

**Rationale:** colocated, behavior-focused tests survive refactors and are
easy to discover; regressions in a shared library are cheap to introduce and
expensive to detect across consumers.

### Accessibility

The library ships no rendered UI today. Any UI it ships MUST make interactive
elements keyboard accessible, give form inputs associated labels, never use
color as the only means of conveying information, give images meaningful
`alt` text (or `alt=""` when decorative), and keep focus states visible.
Data the library emits for rendering (e.g. file names, media metadata) MUST
be sufficient for consumers to meet these rules.

**Rationale:** accessibility is a legal requirement in many jurisdictions and
improves usability for all users.

### Performance

Unused dependencies MUST be removed; runtime dependencies MUST be minimal and
justified (currently `eventemitter3`, and `libphonenumber-js/max` for
back-in-stock contact validation, which the UMD bundle inlines). Heavy
computations (e.g. MP3 encoding, message stream processing, phone number
parsing) MUST be memoized, debounced, or kept off hot paths when triggered
by frequent events. Collections that grow with conversation length (state
messages, stored conversation, history pages) MUST be paginated or capped
and keyed by stable message IDs rather than array indices. Subscriptions,
timers (ping, reconnect, stream timeouts), observers, media streams, and
global listeners the library registers MUST be released on `disconnect()`
and `destroy()`. Bundled assets MUST be optimized. Bundle size impact SHOULD
be measured against the current `dist/` output before adding a dependency.
Initial load SHOULD prioritize what consumers need above the fold (e.g.
defer recorder and converter work until used).

**Rationale:** the library runs inside storefronts where bundle size, main
thread time, and memory stability over long sessions directly affect
conversion.

### Internationalization

User-facing strings MUST NOT be hardcoded; they MUST be externalized to
locale files, and locale files SHOULD keep parity across supported languages.
New user-facing strings introduced in a PR MUST be localized before merge.
Developer-facing error and log messages are not user-facing strings and MUST
be in English (IX). The library MUST respect the configured language when it
formats dates, numbers, or currency for display; otherwise it MUST emit raw
values (ISO timestamps, numbers) for consumers to format.

**Rationale:** externalized strings enable translation without code changes;
leaving display formatting to the locale-aware layer prevents inconsistent
output.

### Defensive Programming

Applies XVII to runtime guards. Defensive guards (null checks, fallback
branches, runtime assertions) SHOULD only be added when the invalid state is
realistically reachable — for example, at the WebSocket, HTTP, and browser
API boundaries — and SHOULD NOT repeat checks already enforced by
TypeScript types or by the boundary validators. Root causes MUST be fixed
rather than masked. Guards MUST follow the patterns already established in
the surrounding code (e.g. `src/utils/validators.js`).

**Rationale:** unnecessary guards obscure real logic; fixing root causes
yields more robust code than layers of protection.

### Maintainability

Applies XVII's single source of truth. Business rules (allowed file types,
size limits, message type mapping, stream component types, retry policy,
back-in-stock defaults) MUST NOT be duplicated; they MUST be centralized in
a single source of truth such as `src/utils/constants.js` or the owning
module under `src/modules/`. Local duplication of utility code MAY exist
when extraction would create unnecessary coupling. Abstractions SHOULD only
be created when a clear pattern exists across multiple use cases.

**Rationale:** premature abstraction creates coupling worse than the
duplication it removes; centralize rules, tolerate incidental duplication.

## UI and Styling Standards

The library ships no markup or CSS today. These rules apply to any styles the
repository introduces.

### Styling Standards

CSS selectors MUST use classes only; IDs MUST be reserved for JavaScript
targeting when no alternative exists. Nested selectors SHOULD be avoided.
Design system tokens (colors, spacing, typography) MUST be used instead of
hardcoded values whenever available.

**Rationale:** avoiding IDs and deep nesting prevents specificity wars;
tokens are the single source of truth for the visual language.

### BEM Methodology

CSS class names MUST follow BEM. Blocks MUST be independent components
(`.button`). Elements MUST use double underscores (`.button__text`).
Modifiers MUST use double hyphens (`.button--large`). Elements MUST NOT be
nested in class names (`.block__elem`, not `.block__elem1__elem2`).

**Rationale:** BEM provides scoped, collision-free CSS that does not clash
with the host storefront's styles.

## Engineering Standards

- Runtime code targets ES2020 and MUST stay compatible with the build
  targets in `rollup.config.js` and `tsconfig.json`.
- The build MUST produce valid CJS, ESM, and UMD bundles plus TypeScript
  declarations.
- CI runs on Node.js 24; dependencies MUST be added through `npm` with the
  lockfile updated in the same pull request.
- Formatting and linting MUST follow `eslint.config.mjs` (Prettier rules:
  2 spaces, single quotes, semicolons, trailing commas, 80 columns, LF).
- External integrations (WebSocket, browser media and storage APIs) MUST sit
  behind thin, event-driven adapters so logic stays testable with mocks.
- README documentation for new initialization options, events, lifecycle
  changes, and migration steps MUST be updated alongside code.

## Delivery Workflow

- Specs MUST open with the "Inheritance from Product Spec" or the "Origin
  Without Product Spec" section (II) and capture user scenarios, edge
  cases, functional and non-functional requirements, and measurable success
  criteria before planning.
- Plans MUST include a Constitution Check covering: spec origin path,
  traceability and divergences, public contract and SemVer impact, security
  and client trust boundary, observability, type safety and toolchain, file
  size and naming, transport and data boundaries, async state correctness,
  proportional design and change scope, verification integrity, tests and
  coverage, and changelog.
- Tasks MUST include test work, security or configuration work, changelog
  and README updates, and any consumer-facing follow-up required for release.
- Pull requests MUST explain behavioral impact, breaking changes, and
  required consumer migration.
- Complexity exceptions MUST be documented in the plan with the simpler
  alternative that was rejected.

## Governance

This constitution is the authoritative engineering policy for the Weni
WebChat Service repository and supersedes other practices. It is derived from
the VTEX CX engineering base and frontend base constitutions; on conflict,
engineering base rules prevail over frontend rules, which prevail over
project-specific adaptations. All specifications, plans, tasks, and reviews
MUST enforce it.

**Amendment Process**:
1. Propose changes in a pull request that updates
   `.specify/memory/constitution.md` and any affected templates.
2. Record the version bump rationale and provenance in the Sync Impact
   Report.
3. Obtain approval from the maintainers responsible for the library and its
   package distribution.
4. Re-sync with the base constitutions when they change; a project
   exception to a base MUST be stated in the affected article with its
   justification.

**Versioning Policy**:
- MAJOR: remove or materially redefine a principle or governance rule.
- MINOR: add a principle or section, or materially expand guidance.
- PATCH: clarify wording, examples, or non-semantic guidance.

**Compliance Review**:
- Every plan MUST pass the Constitution Check before design and after
  design is complete; `/speckit.analyze` MUST treat a violated MUST as
  CRITICAL.
- Every pull request MUST show how tests, error handling, contract impact,
  and the changelog were addressed.
- Reviewers MUST reject changes that bypass required tests, security rules,
  or release coordination.
- Open exceptions MUST be documented in the plan or pull request and
  approved explicitly.

**Version**: 2.2.0 | **Ratified**: 2026-03-09 | **Last Amended**: 2026-12-01
