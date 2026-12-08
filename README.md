# JARVIS

JARVIS is Zakk’s personal AI command center, built as a Next.js Progressive Web App for iPhone and iPad. The offline demo runs without credentials. Follow the [mobile Phase 2 setup](docs/PHASE_2_SETUP.md) for live AI and synchronized history. Open the dashboard, use Quick Commands or the keyboard, add tasks, save memories, and customize the daily briefing from Settings. The [Work Mode guide](docs/WORK_MODE.md) covers on-device work tools and optional mode synchronization.

## Use on iPhone or iPad

1. Open the deployed HTTPS URL in Safari.
2. Tap **Share → Add to Home Screen**. Enable **Open as Web App** if Safari offers it.
3. Launch JARVIS from the Home Screen. If you try the microphone, grant permission when Safari asks. The keyboard remains available on every supported display size.

The demo uses scripted replies and sample service data. Push-to-talk uses speech recognition provided by the browser, which may depend on the operating system’s speech service and an internet connection. Voice replies use available local device voices. Tasks, chat history, preferences and manually saved memories are stored in browser storage. Use sample data until secure sign-in and synchronized storage are available.

## Project layout

| Path | Purpose |
| --- | --- |
| `app/` | Next.js routes, metadata, manifest and responsive styles |
| `components/` | Command center, Canvas orb and management panels |
| `app/api/live/` | Private authentication, data and AI endpoints |
| `supabase/migrations/` | Live database schema, access policies and usage limits |
| `lib/demo.ts` | Typed dashboard fixtures, preferences and demo command engine |
| `public/` | App icons and production service worker |
| `tests/` | Unit and browser checks |
| [Development status](DEVELOPMENT_STATUS.md) | Verified work, open items and next task |
| [Roadmap](docs/ROADMAP.md) | Architecture and phased implementation |
| [Deployment](docs/DEPLOYMENT.md) | GitHub, Vercel and iOS setup through the browser |

## Cloud development

Use the Codex Cloud workspace or a GitHub Codespace opened in Safari. These commands run inside that cloud workspace.

```sh
npm ci
npm run dev
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Use Node.js 24 for development and deployment. Playwright starts the production build when port 3000 is free. Set `JARVIS_CHROMIUM_PATH` in the cloud shell to use an existing Chromium binary. Registering the service worker only in production keeps its cache out of the development loop.
