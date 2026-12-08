"use client";

import { useState, type ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import { passwordProblem } from "../lib/recovery";
import { LiveAccessPanel, useLiveAccess } from "./live-access";
import { livePost } from "./live-client";
import { RecoveryRequest } from "./recovery-request";

function AuthShell({ title, children }: { title: string; children: ReactNode }) {
  return <main className="auth-shell">
    <section className="panel auth-panel">
      <div className="auth-brand"><ShieldCheck size={19} /> JARVIS ACCOUNT</div>
      <h1>{title}</h1>
      {children}
    </section>
  </main>;
}

export function AccountSignIn() {
  const access = useLiveAccess();
  return <AuthShell title="Sign in">
    <LiveAccessPanel access={access} signinComplete={() => window.location.assign("/")} />
    <a className="auth-text-button" href="/">Back to JARVIS</a>
  </AuthShell>;
}

export function ResetPassword({ link }: { link: "ready" | "invalid" | null }) {
  const [method, setMethod] = useState<"link" | "code">(link === "ready" ? "link" : "code");
  const [requesting, setRequesting] = useState(false);
  const [updated, setUpdated] = useState<{ sessionsRevoked: boolean } | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(link === "invalid" ? "The reset link is missing or expired. Use an email code or request a new message." : "");

  return <AuthShell title={updated ? "Password updated" : requesting ? "Request a reset email" : "Reset your password"}>
    {updated ? <>
      <p role="status">Your password has changed. Sign in with your new password.</p>
      {!updated.sessionsRevoked && <p>Some other sessions may remain active until they expire.</p>}
      <a className="primary-button" href="/sign-in">Sign in</a>
    </> : requesting ? <RecoveryRequest onBack={() => setRequesting(false)} /> : <>
      <p>{method === "link" ? "Choose a new password to complete your reset." : "Enter the code from your most recent password reset email and choose a new password."}</p>
      {error && <p className="auth-error" role="alert">{error}</p>}
      <form className="live-signin" onSubmit={async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const values = new FormData(form);
        const password = values.get("password");
        const confirmation = values.get("confirmation");
        const problem = passwordProblem(password, confirmation);
        if (problem) { setError(problem); return; }
        setError("");
        setPending(true);
        try {
          const response = await livePost<{ sessionsRevoked: boolean }>("recovery/reset", {
            method, code: method === "code" ? values.get("code") : undefined, password, confirmation,
          });
          form.reset();
          setUpdated(response);
        } catch (failure) {
          setError(failure instanceof Error ? failure.message : "Could not reset your password. Try again.");
        } finally {
          setPending(false);
        }
      }}>
        {method === "code" && <label>Email code<input type="text" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,10}" maxLength={10} required /></label>}
        <label>New password<input type="password" name="password" autoComplete="new-password" minLength={12} maxLength={72} aria-describedby="password-requirement" required /></label>
        <small id="password-requirement">Use at least 12 characters.</small>
        <label>Confirm new password<input type="password" name="confirmation" autoComplete="new-password" minLength={12} maxLength={72} required /></label>
        <button type="submit" className="primary-button" disabled={pending}>{pending ? "Updating…" : "Update password"}</button>
      </form>
      <div className="button-row auth-reset-links">
        {method === "link" && <button type="button" className="auth-text-button" onClick={() => { setError(""); setMethod("code"); }}>Use an email code</button>}
        <button type="button" className="auth-text-button" onClick={() => { setError(""); setRequesting(true); }}>Request a new email</button>
        <a className="auth-text-button" href="/sign-in">Back to sign-in</a>
      </div>
    </>}
  </AuthShell>;
}
