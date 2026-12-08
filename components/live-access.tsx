"use client";

import { useCallback, useEffect, useState } from "react";
import { LiveError, livePost, liveRequest } from "./live-client";
import { RecoveryRequest } from "./recovery-request";

type Session = { configured: boolean; authenticated: boolean };

export function useLiveAccess() {
  const [session, setSession] = useState<Session>({ configured: false, authenticated: false });
  const [enabled, setEnabled] = useState(true);
  const [online, setOnline] = useState(true);
  const [problem, setProblem] = useState("");
  const [loaded, setLoaded] = useState(false);

  const refresh = useCallback(async (signal?: AbortSignal) => {
    try {
      const next = await liveRequest<Session>("session", { signal });
      setSession(next);
      setProblem("");
    } catch (error) {
      if (signal?.aborted) return;
      setProblem(error instanceof Error ? error.message : "Live connection unavailable.");
    } finally {
      if (!signal?.aborted) setLoaded(true);
    }
  }, []);

  useEffect(() => {
    const abort = new AbortController();
    const onOnline = () => { setOnline(true); void refresh(abort.signal); };
    const onOffline = () => { setOnline(false); setProblem("Offline · using the local demo until the connection returns."); };
    if (navigator.onLine) onOnline();
    else onOffline();
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      abort.abort();
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [refresh]);

  async function signIn(email: string, password: string) {
    const next = await livePost<Session>("session", { email, password });
    setSession(next);
    setProblem("");
    setEnabled(true);
  }

  async function signOut() {
    const next = await liveRequest<Session>("session", { method: "DELETE" });
    setSession(next);
    setEnabled(false);
  }

  function handleFailure(error: unknown) {
    if (!(error instanceof LiveError)) return;
    if (error.status === 401 || error.status === 403) {
      setProblem(error.message);
      // Confirm the session before changing the workspace: a route-specific failure is not a sign-out.
      void refresh();
    } else if (error.status === 0 || error.status === 503) {
      setProblem(error.message);
    }
  }

  return {
    ...session, online, loaded, problem, signIn, signOut, handleFailure,
    live: session.authenticated && enabled && online,
    activate: () => { setProblem(""); setEnabled(true); },
    demo: () => { setProblem(""); setEnabled(false); },
    retry: () => refresh(),
  };
}

export function LiveAccessPanel({ access, signinComplete }: { access: ReturnType<typeof useLiveAccess>; signinComplete?: () => void }) {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [recovering, setRecovering] = useState(false);
  return <div className="live-access">
    <p>{access.live ? "Connected to your private workspace." : access.authenticated ? "Signed in · demo mode selected." : access.configured ? "Sign in to use your private workspace and live AI." : "Live services are not configured. The demo is available."}</p>
    {access.problem && <p role="status">{access.problem}</p>}
    {error && <p className="voice-notice" role="alert">{error}</p>}
    {access.authenticated ? <div className="button-row">
      {!access.live && <button className="primary-button" disabled={!access.online} onClick={() => { access.activate(); signinComplete?.(); }}>Resume live mode</button>}
      {access.live && <button className="secondary-button" onClick={access.demo}>Switch to demo</button>}
      <button className="secondary-button" disabled={pending || !access.online} onClick={async () => {
        setError(""); setPending(true);
        try { await access.signOut(); }
        catch (failure) { setError(failure instanceof Error ? failure.message : "Sign-out failed."); }
        finally { setPending(false); }
      }}>Sign out</button>
    </div> : access.configured && recovering ? <RecoveryRequest onBack={() => setRecovering(false)} online={access.online} /> : access.configured ? <form className="live-signin" onSubmit={async (event) => {
      event.preventDefault();
      const values = new FormData(event.currentTarget);
      setError(""); setPending(true);
      try { await access.signIn(String(values.get("email")), String(values.get("password"))); signinComplete?.(); }
      catch (failure) { setError(failure instanceof Error ? failure.message : "Sign-in failed."); }
      finally { setPending(false); }
    }}>
      <label>Email<input type="email" name="email" autoComplete="username" maxLength={254} required /></label>
      <label>Password<input type="password" name="password" autoComplete="current-password" maxLength={512} required /></label>
      <div className="button-row">
        <button type="submit" className="primary-button" disabled={pending || !access.online}>{pending ? "Signing in…" : "Sign in"}</button>
        <button type="button" className="auth-text-button" disabled={pending} onClick={() => { setError(""); setRecovering(true); }}>Forgot password?</button>
      </div>
    </form> : access.problem && access.online ? <button className="secondary-button" onClick={() => { void access.retry(); }}>Check connection</button> : null}
  </div>;
}
