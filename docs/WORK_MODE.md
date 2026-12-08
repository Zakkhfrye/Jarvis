# Work Mode

On the JARVIS dashboard, tap **Work Mode** or the briefcase icon. Tap **Switch to Personal Mode** to return. Switching takes effect immediately on the current device.

Work Mode uses a quieter interface without the animated orb. The work assistant runs local commands and provides professional templates for priorities, agendas and email drafts. The calculator supports basic arithmetic and parentheses. **Personal tasks** opens the same browser-local task list as Personal Mode.

Work conversations stay in a separate history in the current browser. Use **Work history** to search or clear it. Work commands are not sent to OpenAI or Supabase, and Work Mode has no corporate connections or file uploads. Personal dashboard modules and family memories are available through Personal Mode. The microphone starts off. The dictation control appears only when the browser reports that on-device English speech recognition is installed, and it never falls back to an online speech service.

## Synchronize the mode selection

1. If live JARVIS has not been configured, follow [Phase 2 mobile setup](PHASE_2_SETUP.md) first. Work tools remain usable without a connection.
2. From Safari, open your existing Supabase project. Go to **SQL Editor → New query**. Open the [Work Mode migration](https://github.com/Zakkhfrye/Jarvis/blob/main/supabase/migrations/202612080002_workspace_mode.sql), tap **Raw**, and copy the SQL into the editor. Tap **Run** once. No additional Vercel environment variables are required.
3. Sign in to the same JARVIS account on your iPhone and iPad. Switch modes on one device. The other device picks up the active mode when its app comes to the foreground or during the next eight-second refresh. Only the Personal or Work preference is synchronized.
