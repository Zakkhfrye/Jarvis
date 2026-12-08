# Development status

## Phase 1 · implemented

- Built the Next.js PWA and responsive dashboard with safe-area padding, portrait and landscape layouts, and a distraction-free command center mode.
- Implemented the gold Canvas orb with seven interaction states, rotating rings, particles, state-driven waveforms, performance mode and system reduced-motion support.
- Added a credential-free demo with scripted text commands, a conversation transcript, native push-to-talk where the browser offers it, local device speech, microphone mute and interruption.
- Added customizable dashboard modules, an on-demand sample briefing, quick commands, local tasks and persistent browser settings.
- Added a manual memory library with create, edit, search, confirmed deletion and JSON export. Settings can export or reset all local demo data.
- Added an installable manifest, app icons and a production service worker for the offline demo shell.
- Added a deployment guide, roadmap, agent instructions and an environment template.

## Phase 2 · implemented, awaiting account configuration

- Added single-account Supabase authentication with server-managed cookies, owner UID checks, and database row-level security. Live routes require authorization and mutations check the deployed origin.
- Added live OpenAI Responses text, optional web search with citations, and image or document analysis. Live mode shows provider errors and keeps its data separate from the demo.
- Added Realtime voice with selectable voices, automatic foreground turn detection, mute, speech interruption, audio-driven orb states, and saved transcripts. The server exchanges a short-lived OpenAI credential for the WebRTC answer.
- Added synchronized saved memories, conversation search and whole-conversation deletion. The live views refresh on focus and poll while visible. Text and voice use recent saved memory and conversation context.
- Added live connection and personality settings, a UTC usage ledger, and server-enforced limits on requests, credential issuance and estimated spending.

## Work Mode

- Added an immediate dashboard switch between Personal and Work, a reduced-motion workspace, and privacy indicators.
- Added an on-device work assistant with professional templates, calculator, and access to the browser-local personal task list.
- Work conversation history is stored separately on each device. The microphone starts off and optional dictation requires browser-provided on-device recognition.
- Mode synchronization uses the authenticated preference endpoint and requires the [Work Mode migration](docs/WORK_MODE.md#synchronize-the-mode-selection). Work inputs and history remain local.

## Password recovery

- Added Forgot password to the existing sign-in form and a mobile Reset password page.
- Recovery uses the existing Supabase Auth user, owner allowlist, and same-origin checks. The default email link requires the browser-bound verifier. The optional email code supports separate browsers.
- The [mobile guide](docs/PASSWORD_RECOVERY.md) covers the Supabase redirect allowlist and optional email template. Production inbox delivery and the owner's password should be verified by the account owner.

## Appearance and Theme

Added six presets, custom colors, a live orb preview, and controls for glow, speed, particles, transparency, font size, and interface sounds. The palette applies to the dashboard, account pages, controls, and menus. It saves in the current browser immediately. The [appearance migration](docs/APPEARANCE.md#synchronize-appearance-across-devices) enables preference sync for the signed-in owner.

## Verification

The appearance production build, TypeScript check, 15 unit and database tests, and 23 Playwright tests passed. Appearance checks cover all six presets, contrast, live updates, local persistence, mobile layouts, sound controls, and two-browser synchronization against test services. Physical-device sound and cloud preference sync await owner verification after the migration. Recovery coverage includes the real server handlers against a test Supabase Auth service, PKCE, one-time code expiry and reuse, wrong-owner rejection, and sign-in with the new password. The browser checks covered layout, local history isolation, mode-only synchronization, and explicit on-device dictation. A separately configured test server rejected unsigned requests, a foreign origin and an unauthorized email. npm audit reported zero known dependency vulnerabilities. Provider interactions and WebRTC events in browser tests use controlled fixtures. The PostgreSQL migration test runs against PGlite with test Auth roles. Real Supabase and OpenAI requests, microphone capture and Home Screen behavior on physical iPhone and iPad require the owner's configured accounts.

## Current limits

- Phase 1 is deployed at [jarvisv2-zeta.vercel.app](https://jarvisv2-zeta.vercel.app). Live mode requires the [Phase 2 mobile setup](docs/PHASE_2_SETUP.md). The demo stays available without live credentials.
- Live history shows up to 250 messages in each conversation. Text context includes a bounded number of recent turns and saved memories. Live attachments are limited to 3 MB, and browser-local demo data remains separate from synchronized data.
- Voice runs in the foreground for up to 90 seconds in the app. Its estimated cost is a fixed reservation per session. Provider charges may differ, and the application does not control billing for an already established direct connection.
- Passkeys, account deletion, scheduled workflows, provider dashboard integrations and Apple Shortcuts remain future work.

## Next task

Apply the appearance migration in Supabase and verify preference sync on iPhone and iPad. Complete the live-device checks for text, Realtime voice, and recovery email before starting Phase 3.
