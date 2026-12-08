# Apple Reminders bridge (initial read-only snapshot)

Modern upgraded iCloud Reminders generally are not available over the legacy CalDAV VTODO interface. JARVIS is a web app, so it cannot invoke native EventKit. Apple Shortcuts can read a user-selected Reminders list with device permission. This implementation copies only the titles of currently incomplete reminders from one selected list, not notes, dates, contacts, or account credentials. Each upload replaces the previous snapshot atomically; it does not edit Apple Reminders. Local JARVIS tasks remain separate.

## Deployment
1. Apply the reviewed schema in [reminders-schema.sql](reminders-schema.sql) to the JARVIS Supabase project as a tracked migration. Verify RLS is enabled and only the service_role has grants. Do not grant anonymous or authenticated table access.
2. Generate a high-entropy random password of at least 32 characters using a password manager. Save it privately as the sensitive production-only Vercel variable JARVIS_REMINDERS_SYNC_TOKEN. This is a dedicated write-only credential; do not use the Apple password or any other account credential. Never paste it into chat, GitHub or a shared shortcut. Redeploy the reviewed main commit with production variables.
3. In Shortcuts on an Apple device, create a private shortcut called Sync JARVIS Reminders.
   - Find Reminders: filter by List = the exact personal list you want and Is Completed = false. Do not select corporate-managed lists.
   - Extract the Title/Name text from each result (Get Details of Reminders or Repeat with Each). Collect the texts into a list, not reminder objects. If no reminders match, send an empty JSON array.
   - Get Contents of URL: https://jarvisv2-zeta.vercel.app/api/live/reminders ; method POST; header Authorization = Bearer followed by a space and the dedicated token; Content-Type = application/json; request body JSON with list (Text, selected list name) and tasks (Array, extracted titles). Example shape: {"list":"To Do","tasks":["Example task"]}.
   - Show Result to check the returned ok/count. Test with a non-sensitive personal list and an empty list before enabling automation. Exact action labels may differ by iOS version.
4. Open signed-in JARVIS Personal Mode > Tasks. Refresh list; verify the last synced timestamp and open task titles. Add or complete a reminder in Apple Reminders, rerun the shortcut, refresh JARVIS and compare.
5. Optional: use a Shortcuts personal automation (e.g. selected times of day) that runs this shortcut, subject to device permission and OS automation restrictions. JARVIS refreshes the stored snapshot on opening/focus and once per minute while visible; it does not trigger Apple Shortcuts from its background or retrieve live device reminders without the shortcut.

## Boundaries
The token authorizes writing the owner's selected snapshot only. It does not allow reading tasks or signing into JARVIS. The GET endpoint requires the existing owner-authenticated session. The snapshot table is server-only with RLS and no client grants. No event data or task data is sent to OpenAI by this feature. The dashboard briefing displays the last uploaded snapshot, not a live Apple query. To disconnect, revoke/delete the production token, redeploy, remove the shortcut, and delete the snapshot row through an authorized database admin. Do not delete the existing local task list.

A genuine two-way, immediate Reminders integration would require a separate native Apple application or an additional supported on-device synchronization workflow. Due dates, flags, reminder editing, completion from JARVIS, and multi-list selection are not included in this first version.
