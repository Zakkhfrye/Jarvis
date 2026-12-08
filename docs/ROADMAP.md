# Development roadmap

## Phase 1 · Command center

The app runs independently with local browser storage and a deterministic command engine. Dashboard modules use stable IDs and typed sample data. The Canvas orb consumes an explicit interaction state so live voice can later drive the same view. Tasks and manually saved memories can be managed independently of chat. The production service worker caches the public demo shell and static assets.

## Phase 2 · Secure account, live AI and memory

Implemented the single-owner password flow, row-level security, live Responses and Realtime WebRTC, user-managed synchronized memory, conversation history and usage limits. The [mobile setup guide](PHASE_2_SETUP.md) covers provider authorization and device verification.

Passkey or biometric-backed authentication, account deletion and full account data export remain future enhancements. Account-level billing comes from the provider. JARVIS enforces its own request, voice credential and estimated budget limits.

## Phase 3 · Personal services and briefings

Use official OAuth/API integrations for personal calendar, email, weather, news and reminders. Add provider scopes per capability, explicit connect and disconnect, and sample/live provenance in module output. Build scheduled morning briefings with timezone-aware scheduling and idempotency. Leave employer accounts disconnected unless Zakk separately authorizes them.

## Phase 4 · Smart home and finances

Represent supported read and control capabilities separately for each device and provider. Evaluate SmartThings and its reported device capabilities before adding Samsung TV, Family Hub, lighting or lock controls. Evaluate current official Arlo and Alexa APIs separately. Keep entries as unavailable where a provider does not expose a supported personal API. Add audit and short-lived, single-use confirmation for sensitive actions, and verify authorization server-side before dispatch.

Evaluate read-only financial providers independently of ChatGPT connections. Plan consent and disconnect for balances, spending, bills, budgets, net worth, debt, savings and subscriptions. Keep transaction initiation outside the initial integration.

## Phase 5 · Proactive assistance and reliability

Add opt-in notifications, authorized workflows and documented Shortcuts actions. Assess foreground wake-word support with real iOS tests. The app will respect microphone suspension and limits when Safari or the Home Screen app goes into the background. Establish connection health, backups, alerting and operational recovery that Zakk can manage from an iPhone or iPad.
