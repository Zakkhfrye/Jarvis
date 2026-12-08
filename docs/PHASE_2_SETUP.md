# Enable live JARVIS from iPhone or iPad

JARVIS continues to run in demo mode while the live configuration is incomplete. Use Safari with the same GitHub and Vercel account as the existing project. The Phase 2 code uses the existing deployment at [jarvisv2-zeta.vercel.app](https://jarvisv2-zeta.vercel.app).

## 1. Create and restrict the Supabase project

1. Open [Supabase](https://supabase.com/dashboard) in Safari. Choose **New project**, select your organization and region, set a database password, and save it in your password manager. JARVIS does not need that database password.
2. In **SQL Editor → New query**, paste the [Phase 2 migration](https://github.com/Zakkhfrye/Jarvis/blob/main/supabase/migrations/202612080001_jarvis_live.sql). On the GitHub file page, use **Raw** to open the plain SQL before copying. Tap **Run** once.
3. Open **Authentication → Users → Add user → Create new user**. Enter the email and a strong password you will use to sign in to JARVIS. Enable **Auto Confirm User** if shown. Open the new user and copy its **User UID**.
4. In **Authentication → Sign In / Providers**, disable **Allow new users to sign up**. Keep the **Email** provider enabled. Under **URL Configuration**, set **Site URL** to `https://jarvisv2-zeta.vercel.app`.
5. In **SQL Editor → New query**, paste the statement below, replace `YOUR_USER_UID` with the copied UUID, and tap **Run**. JARVIS matches this database allowlist and the UID configured in Vercel.

```sql
insert into public.jarvis_owner (user_id) values ('YOUR_USER_UID');
```

6. Copy the **Project URL** from the project's **Connect** dialog. In **Settings → API Keys**, copy the **Publishable** key and the **Secret** key. Use a newly created secret key if one is missing. Keep the secret key in Supabase or your password manager until you paste it into Vercel.

## 2. Create an OpenAI project key

1. Open the [OpenAI API platform](https://platform.openai.com/settings/organization/projects) and create a separate **JARVIS** project.
2. Set up billing if needed. In the project’s **Limits** section, set a small project budget and alerts. The OpenAI project budget is an alert threshold. JARVIS separately enforces its own request and voice credential limits.
3. In the JARVIS project’s **API Keys**, create a project key or a project service-account key. Give it access to Responses and Realtime if you choose restricted permissions. Copy the secret directly into Vercel.

## 3. Set Production environment variables and redeploy

Open the [Vercel dashboard](https://vercel.com/dashboard). Select the existing **jarvisv2** project, then **Settings → Environment Variables → Add New**. Add the seven entries below to **Production**. Mark the permanent OpenAI and Supabase secret keys **Sensitive** if Vercel offers that control.

| Name | Value |
| --- | --- |
| `JARVIS_APP_ORIGIN` | `https://jarvisv2-zeta.vercel.app` |
| `JARVIS_OWNER_EMAIL` | The email of the Supabase Auth user you created |
| `JARVIS_OWNER_ID` | The same User UID you inserted in SQL |
| `SUPABASE_URL` | Your Supabase Project URL |
| `SUPABASE_PUBLISHABLE_KEY` | The Supabase Publishable key |
| `SUPABASE_SECRET_KEY` | The Supabase Secret key |
| `OPENAI_API_KEY` | Your OpenAI project API key |

Save the entries. Go to **Deployments**, open the menu on the latest Production deployment, and choose **Redeploy**. Use the same project and domain so existing Phase 1 demos and Home Screen installations keep their origin. Put the keys only into the service dashboards. Keep a copy of your JARVIS sign-in password in iCloud Passwords or another password manager.

## 4. Verify on both devices

1. Open JARVIS in Safari and go to **Settings → Connection status → Sign in**. Use the email and password for the Supabase Auth account.
2. Check the **LIVE MODE** badge, send a short text request, and verify that **Live usage today** shows one request. Try **Search the web** on a separate question and open a citation.
3. Save a new memory and sign in on the other device. Open **Memory** and **Conversations**. Changes appear on foreground refresh or within roughly eight seconds while the relevant view remains open.
4. Select a voice under **Settings → Personality and voice**. Open **Command Center**, tap the microphone, allow access, and have a short conversation. Try interrupting with speech or **Interrupt speech**. Tap the square to close the session. Repeat from the Home Screen app if you installed it.
5. Switch to demo through the mode badge whenever you want local-only testing. If the network drops, JARVIS shows the offline demo. Use **Resume live mode** after connectivity returns.

## Usage and privacy

Text requests use GPT-5 mini with an optional Responses web search tool. Voice uses GPT Realtime 2.1 over WebRTC. The server exchanges a 30-second OpenAI client credential for a WebRTC answer. The browser receives the answer and streams audio directly to OpenAI over the resulting connection. Live memory and chat text are stored in Supabase. Text requests send selected saved memories and recent conversation turns to OpenAI. Realtime sends microphone audio and selected context directly to OpenAI for the duration of the session. JARVIS stores text transcripts and attachment filenames. Attachment contents are sent for analysis and are not stored by JARVIS.

The Settings estimate uses GPT-5 mini token rates and tool calls, plus a fixed $0.05 reserve per Realtime credential. The server atomically limits daily requests, estimated spend and the rate at which new credentials can be issued. The normal browser voice session closes after 90 seconds or when it goes into the background. A direct OpenAI connection already established with a client credential is metered by OpenAI, and JARVIS’s estimate is not a provider billing cap. Consult [OpenAI billing and usage](https://platform.openai.com/usage) for charges. Supabase Free and Vercel Hobby have provider limits.

References: [OpenAI Responses web search](https://developers.openai.com/api/docs/guides/tools-web-search), [file inputs](https://developers.openai.com/api/docs/guides/pdf-files), [Realtime WebRTC](https://developers.openai.com/api/docs/guides/realtime-webrtc/), [GPT-5 mini](https://developers.openai.com/api/docs/models/gpt-5-mini), [GPT Realtime 2.1](https://developers.openai.com/api/docs/models/gpt-realtime-2.1), [Supabase password sign-in](https://supabase.com/docs/reference/javascript/auth-signinwithpassword), [Supabase row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security).

## Optional Work Mode synchronization

To synchronize the active workspace across signed-in devices, apply the [Work Mode migration](WORK_MODE.md#synchronize-the-mode-selection) after the Phase 2 migration.

## Enable password recovery

Add the exact recovery callback to the Supabase redirect allowlist. See the [mobile password recovery guide](PASSWORD_RECOVERY.md) for the default email link and optional email code.

## Optional appearance synchronization

Follow the [Appearance and Theme guide](APPEARANCE.md#synchronize-appearance-across-devices) to enable account sync for presets and customizations.
