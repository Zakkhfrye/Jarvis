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

## Verification

The production build, TypeScript check, seven unit and database tests, and nine Chromium browser tests passed. A separately configured test server rejected unsigned requests, a foreign origin and an unauthorized email. npm audit reported zero known dependency vulnerabilities. Provider interactions and WebRTC events in browser tests use controlled fixtures. The PostgreSQL migration test runs against PGlite with test Auth roles. Real Supabase and OpenAI requests, microphone capture and Home Screen behavior on physical iPhone and iPad require the owner's configured accounts.

## Current limits

- Phase 1 is deployed at [jarvisv2-zeta.vercel.app](https://jarvisv2-zeta.vercel.app). Live mode requires the [Phase 2 mobile setup](docs/PHASE_2_SETUP.md). The demo stays available without live credentials.
- Live history shows up to 250 messages in each conversation. Text context includes a bounded number of recent turns and saved memories. Live attachments are limited to 3 MB, and browser-local demo data remains separate from synchronized data.
- Voice runs in the foreground for up to 90 seconds in the app. Its estimated cost is a fixed reservation per session. Provider charges may differ, and the application does not control billing for an already established direct connection.
- Passkeys, account deletion, scheduled workflows, provider dashboard integrations and Apple Shortcuts remain future work.

## Next task

Apply the migration, authorize Zakk’s account, and add the seven production variables to the existing Vercel project. Verify text, Realtime voice and synchronization on both devices before starting Phase 3.
