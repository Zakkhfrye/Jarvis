# Development roadmap

## Phase 1 · Command center

The app runs independently with local browser storage and a deterministic command engine. Dashboard modules use stable IDs and typed sample data. The Canvas orb consumes an explicit interaction state so live voice can later drive the same view. Tasks and manually saved memories can be managed independently of chat. The production service worker caches the public demo shell and static assets.

## Phase 2 · Secure account, live AI and memory

- Establish a personal Supabase project with cookie-based sessions, per-user row-level security and tests that try to read and mutate data across two accounts. Add passkey or biometric-backed login only after verifying a supported auth flow on Safari and an iOS Home Screen installation.
- Introduce a repository interface for tasks, preferences, conversations and memories. Use server timestamps and row versions for conflicts. Make demo-to-live import explicit. Keep browser storage for demo, and invalidate old public shell caches before adding any authenticated rendering. Never cache authenticated pages or API responses in the service worker.
- Add authenticated server endpoints for the OpenAI Responses API, supported web search and document and image analysis. Enforce attachment type and size and process uploads only with Zakk’s consent. Camera input will use the iOS picker or supported capture controls.
- Add Realtime WebRTC via short-lived credentials minted on an authenticated server. Keep long-lived API keys server-side. Validate voice selection, permissions, interruption and background behavior on real devices.
- Record usage in a per-user ledger and enforce rate and spend limits before permitting model calls. Reserve budget atomically and reconcile actual usage. Plan sufficiently short Realtime sessions to cap spend. Add security audit events, account deletion and data export. Keep audit entries free of secrets and private prompt content by default.

## Phase 3 · Personal services and briefings

Use official OAuth/API integrations for personal calendar, email, weather, news and reminders. Add provider scopes per capability, explicit connect and disconnect, and sample/live provenance in module output. Build scheduled morning briefings with timezone-aware scheduling and idempotency. Leave employer accounts disconnected unless Zakk separately authorizes them.

## Phase 4 · Smart home and finances

Represent supported read and control capabilities separately for each device and provider. Evaluate SmartThings and its reported device capabilities before adding Samsung TV, Family Hub, lighting or lock controls. Evaluate current official Arlo and Alexa APIs separately. Keep entries as unavailable where a provider does not expose a supported personal API. Add audit and short-lived, single-use confirmation for sensitive actions, and verify authorization server-side before dispatch.

Evaluate read-only financial providers independently of ChatGPT connections. Plan consent and disconnect for balances, spending, bills, budgets, net worth, debt, savings and subscriptions. Keep transaction initiation outside the initial integration.

## Phase 5 · Proactive assistance and reliability

Add opt-in notifications, authorized workflows and documented Shortcuts actions. Assess foreground wake-word support with real iOS tests. The app will respect microphone suspension and limits when Safari or the Home Screen app goes into the background. Establish connection health, backups, alerting and operational recovery that Zakk can manage from an iPhone or iPad.
