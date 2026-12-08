"use client";

import { useState } from "react";
import { recoveryNotice } from "../lib/recovery";
import { livePost } from "./live-client";

export function RecoveryRequest({ onBack, online = true }: { onBack: () => void; online?: boolean }) {
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  return <div className="recovery-request">
    <p>Enter the email address for your JARVIS account.</p>
    {error && <p className="auth-error" role="alert">{error}</p>}
    {sent ? <>
      <p role="status">{recoveryNotice}</p>
      <div className="button-row">
        <a className="secondary-button" href="/reset-password">Enter an email code</a>
        <button type="button" className="secondary-button" onClick={() => setSent(false)}>Send another email</button>
      </div>
    </> : <form className="live-signin" onSubmit={async (event) => {
      event.preventDefault();
      const fields = new FormData(event.currentTarget);
      setError("");
      setPending(true);
      try {
        await livePost("recovery/request", { email: fields.get("email") });
        setSent(true);
      } catch (failure) {
        setError(failure instanceof Error ? failure.message : "Could not request a reset email. Try again.");
      } finally {
        setPending(false);
      }
    }}>
      <label>Email<input type="email" name="email" autoComplete="email" maxLength={254} required /></label>
      <button type="submit" className="primary-button" disabled={pending || !online}>{pending ? "Sending…" : "Send reset email"}</button>
    </form>}
    <button type="button" className="auth-text-button" onClick={onBack}>Go back</button>
  </div>;
}
