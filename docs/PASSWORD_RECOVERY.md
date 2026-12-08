# JARVIS password recovery

## Enable the email redirect in Supabase

1. In Safari, open your existing [Supabase project](https://supabase.com/dashboard). Select **Authentication → URL Configuration**.
2. Confirm that **Site URL** is `https://jarvisv2-zeta.vercel.app`. Under **Redirect URLs**, add exactly `https://jarvisv2-zeta.vercel.app/auth/recovery` and save. Use the precise URL so recovery stays on your JARVIS domain.
3. Under **Authentication → Email Templates → Reset Password**, use the default Supabase reset link (`{{ .ConfirmationURL }}`), or add the optional email code below. If the default email service cannot deliver to your account email, configure **Authentication → SMTP Settings** with your authorized sender. Supabase's default email sender is limited to project team addresses.

The existing Vercel environment variables, user UID, database schema, permissions, and data are sufficient. Password recovery checks the configured owner email against the existing Supabase Auth UID. It checks that UID and the database owner allowlist again before changing the password.

## Reset your password on iPhone or iPad

1. Open [JARVIS Sign in](https://jarvisv2-zeta.vercel.app/sign-in) in Safari, or go to **Settings → Connection status** in the app. Tap **Forgot password?**, enter your authorized email address, and tap **Send reset email**.
2. Open the newest recovery link in the same Safari browser that requested it. If you requested the link from an installed Home Screen app and Mail opens a separate browser session, request the link in Safari or use the email code below.
3. Enter your new password twice and tap **Update password**. Use at least 12 characters and no more than 72 UTF-8 bytes. Sign in again with the new password. JARVIS asks Supabase to revoke refresh sessions after a successful reset. An access token already issued on another device can remain valid until its provider expiry.

If a link or code expires or was already used, request a fresh email. Requests use a neutral message to keep the authorized email private. Supabase applies its configured email and code rate limits.

## Optional email code for opening on another device

To support the default link and code entry, replace the **Reset Password** email body with this template. Keep the above redirect URL allowlisted.

```html
<h2>Reset your JARVIS password</h2>
<p><a href="{{ .ConfirmationURL }}">Reset password in the browser where you requested it</a></p>
<p>To reset in a different browser or on another device, open <a href="{{ .SiteURL }}/reset-password">JARVIS Reset Password</a> and enter this one-time code:</p>
<p><strong>{{ .Token }}</strong></p>
<p>Use either the link or the code. If you did not request a reset, you can ignore this email.</p>
```

The reset code appears in the email body. JARVIS checks it server-side and keeps temporary recovery sessions out of the browser. The default link uses a browser-bound PKCE verifier and sends the user to the clean password form after the callback.

[Supabase redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls) · [Supabase email templates](https://supabase.com/docs/guides/auth/auth-email-templates) · [Supabase custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp)
