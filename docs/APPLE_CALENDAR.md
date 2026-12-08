# Private Apple Calendar (iCloud) integration

JARVIS Personal Mode uses a read-only CalDAV reader. It requests the selected calendars' agenda for the next seven local days on opening, foregrounding, every five minutes while visible, or manual refresh. The Calendar tile, next-event preview and Daily Briefing use that same agenda. Events are fetched only when signed in to the owner account in Personal Mode. No calendar event is written into Supabase, localStorage, or the OpenAI chat context by this feature. Responses use private, no-store caching. Work Mode does not fetch the agenda. Event titles, calendar names, dates and times are displayed; descriptions, attendee lists and meeting links are not returned.

## Setup (owner only)

1. On your iPhone, open Calendar, tap Calendars, and confirm the personal calendars are under iCloud. Calendars from Outlook, Google, or local-only accounts are not available via iCloud CalDAV. Do not include corporate calendars.
2. Prefer a separate Apple Account with two-factor authentication, privately share only the desired personal iCloud calendars with that account, set editing permission to read-only, and accept the invitations. This limits access more effectively than granting your primary Apple Account's app-specific credential to an external application. App-specific passwords are not inherently scoped to Calendar.
3. Sign in to [Apple Account](https://account.apple.com/) for the selected account. Go to Sign-In and Security > App-Specific Passwords, create a password named JARVIS Calendar, and keep it private. Never use your primary account password.
4. In the JARVIS **production** Vercel project environment variables, add `ICLOUD_CALENDAR_ACCOUNT` (Apple Account email), `ICLOUD_CALENDAR_APP_PASSWORD` (app-specific password; mark sensitive), and `ICLOUD_CALENDAR_NAMES` (JSON array of exact display names, e.g. `["Personal","Family"]`). Keep the account and password server-only, never prefix with NEXT_PUBLIC_, never commit or share credentials in chat. Use Production only, and redeploy the existing production code after this feature has been released.
5. Sign into JARVIS and open Calendar. Tap Refresh calendar and compare the seven-day view with the Apple Calendar app, including all-day events, recurring events, changed occurrences, and travel time zones.

The connection requests CalDAV server-side recurrence expansion. If the provider fails, the configured calendars are missing/ambiguous, or unexpanded recurring events or unknown timezones are returned, JARVIS shows an unavailable state rather than presenting a misleading partial agenda. Live Apple account compatibility and accuracy still require end-to-end validation with a real authorized account.

## Disconnect

Delete the production calendar app-specific password from Vercel and redeploy. Revoke the app-specific password in Apple Account immediately; remove the private shares if you used a dedicated account.

Apple instructions: [app-specific passwords](https://support.apple.com/en-us/102654), [private calendar sharing](https://support.apple.com/guide/icloud/share-a-calendar-mm6b1a9479/icloud).

This first release reads your schedule only. It does not add, edit or delete calendar events, send calendar information to the AI chat provider, or access your company's Outlook/Teams calendar.
