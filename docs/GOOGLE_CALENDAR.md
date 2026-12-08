# Combined personal calendar

The private iCloud Work calendar can be selected if it is manually maintained and contains only information permitted in this personal application. See [Apple Calendar setup](APPLE_CALENDAR.md); set ICLOUD_CALENDAR_NAMES to ["Work"] for that calendar, or include other authorized names. Do not authorize a corporate-managed account.

Google Calendar sources use the official events.list API, with recurring instances expanded by Google. No write permissions are required.

## Google authorization (initial administrator setup)
1. In your own Google Cloud project, enable Google Calendar API and configure Google Auth Platform with a Web application OAuth client. Use the read-only scope https://www.googleapis.com/auth/calendar.events.readonly. For a personal app, follow Google's publishing and consent requirements; external apps in Testing may issue refresh tokens that expire after seven days.
2. Use Google's OAuth Playground with your own OAuth credentials (register https://developers.google.com/oauthplayground as an authorized redirect URI for this setup). Choose use your own OAuth credentials, authorize the read-only scope separately for each permitted Google account, and exchange the authorization code for tokens. Keep refresh tokens private; never send them in chat. This is an administrator setup, not an in-app sign-in feature.
3. In Google Calendar on the web, Settings > each selected calendar > Integrate calendar, locate its Calendar ID. Use "primary" only for an account's primary calendar. Avoid selecting duplicate holiday feeds.
4. Add these production-only server environment variables in Vercel: GOOGLE_CALENDAR_CLIENT_ID, GOOGLE_CALENDAR_CLIENT_SECRET (sensitive), GOOGLE_CALENDAR_SOURCES (sensitive). The sources variable is a JSON array with one object per Google account. Example placeholder structure:
```json
[
  {"label":"Personal Gmail","refreshToken":"<private token>","calendars":[{"id":"primary","name":"TheToxicTexan"}]},
  {"label":"School Gmail","refreshToken":"<private token>","calendars":[{"id":"primary","name":"School"}]}
]
```
Use actual calendar IDs if these names are not the primary calendar. Never put secrets in GitHub, NEXT_PUBLIC_ variables, screenshots, or chat. Restrict access to the Vercel project. Redeploy only after the combined calendar code is released.
5. Open signed-in JARVIS Personal Mode, refresh Calendar and compare its agenda against the source apps. Each source's status is shown, and partial schedules are explicitly labeled.

The app does not sync the Apple Contacts birthday overlay, device Reminders, local-only events, or unselected subscriptions. It does not automatically mirror Apple Calendar's on-device visibility switches, and this initial list uses source names rather than calendar colors. In-app OAuth authorization UI and calendar writes are not implemented. Google and iCloud require live account validation before accuracy can be established.

References:
- https://developers.google.com/workspace/calendar/api/v3/reference/events/list
- https://developers.google.com/identity/protocols/oauth2/web-server
- https://developers.google.com/oauthplayground
