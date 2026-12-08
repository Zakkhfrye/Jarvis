# Work Mode

Work Mode uses the same visual system as Personal Mode, including the animated orb, dashboard layout, navigation, full-screen command center, and independent appearance preferences. The Work dashboard is distinct from Personal Mode: it does not mount the personal live AI workspace, expose personal memory, or send work messages to OpenAI.

## Choose a color theme for each mode

Personal Mode keeps its existing appearance settings, including any existing cloud synchronization. Work Mode starts with Arc Reactor Blue and stores its own appearance locally on each device. Open Settings → Appearance and Theme in the active mode, select a preset or customize the colors and orb, and switch modes to restore the other workspace's appearance immediately. Reloading or closing the app preserves each selection on that browser. Reset appearance resets the active workspace only. Work appearance does not currently synchronize across devices.

## Microsoft Copilot connection (not connected)

The connection screen currently opens the official Microsoft 365 Copilot site in a separate tab. This is a shortcut, not an embedded chat, OAuth connection, or working API integration. The Work AI composer and AI voice controls are disabled until an approved corporate integration is implemented.

Before any integration is activated:

1. Obtain written company authorization to connect this external application and process company information, including approval of the hosting environment. If required, deploy a company-managed version.
2. Confirm whether the intended provider is Microsoft 365 Copilot or a custom Copilot Studio agent. For Microsoft 365 Copilot, evaluate the [Copilot APIs overview](https://learn.microsoft.com/en-us/microsoft-365/copilot/extensibility/copilot-apis-overview). For a custom agent, evaluate the [Microsoft 365 Agents SDK](https://learn.microsoft.com/en-us/microsoft-365/agents-sdk/).
3. Have the organization's administrator approve the Entra application registration, delegated permissions, redirect URIs, consent, conditional access, and applicable licensing. Do not place Microsoft credentials or tokens into personal databases or GitHub.
4. Implement and verify a dedicated corporate-only provider, tenant and user validation, secure session handling, and company-approved retention. Never fall back to Personal Mode or OpenAI for work prompts. Do not add corporate data to personal history, memories, or dashboards.

The local calculator and generic templates remain available separately. Do not enter confidential corporate information into this personal deployment. Local tool history stays on this device; personal tasks are not shown in the work dashboard. On-device dictation is only offered for the local tools when supported.

## Synchronize the mode selection

1. If live JARVIS has not been configured, follow [Phase 2 mobile setup](PHASE_2_SETUP.md) first. Work tools remain usable without a connection.
2. From Safari, open your existing Supabase project. Go to **SQL Editor → New query**. Open the [Work Mode migration](https://github.com/Zakkhfrye/Jarvis/blob/main/supabase/migrations/202612080002_workspace_mode.sql), tap **Raw**, and copy the SQL into the editor. Tap **Run** once. No additional Vercel environment variables are required.
3. Sign in to the same JARVIS account on your iPhone and iPad. Switch modes on one device. The other device picks up the active mode when its app comes to the foreground or during the next eight-second refresh. Only the Personal or Work preference is synchronized.
