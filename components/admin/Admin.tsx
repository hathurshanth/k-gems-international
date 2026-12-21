"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { request, json } from "./client";
const Workspace = dynamic(() => import("./Portal"), {
  ssr: false,
  loading: () => (
    <p className="wrap state-panel" role="status">
      Opening inventory…
    </p>
  ),
});
type Gate = "loading" | "signedIn" | "signedOut" | "disabled" | "error";
export default function Admin() {
  const [role, setRole] = useState("Owner");
  const [gate, setGate] = useState<Gate>("loading"),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [retry, setRetry] = useState(0);
  const expired = useCallback(() => {
    setGate("signedOut");
    setError("Your session has expired. Sign in again to manage inventory.");
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    request<{ authenticated: boolean; configured: boolean; role?: string }>(
      "/api/admin/auth",
      { signal: controller.signal },
    )
      .then((v) => {
        if (!controller.signal.aborted && v.role) setRole(v.role);
        if (!controller.signal.aborted)
          setGate(
            v.authenticated
              ? "signedIn"
              : v.configured
                ? "signedOut"
                : "disabled",
          );
      })
      .catch(() => {
        if (!controller.signal.aborted) setGate("error");
      });
    return () => controller.abort();
  }, [retry]);
  useEffect(() => {
    if (gate !== "signedIn") return;
    const controller = new AbortController();
    const verify = () => {
      if (!document.hidden)
        void request<{ authenticated: boolean }>("/api/admin/auth", {
          signal: controller.signal,
        })
          .then((v) => {
            if (!controller.signal.aborted && !v.authenticated) expired();
          })
          .catch(() => {});
    };
    const id = setInterval(verify, 60000);
    document.addEventListener("visibilitychange", verify);
    return () => {
      controller.abort();
      clearInterval(id);
      document.removeEventListener("visibilitychange", verify);
    };
  }, [gate, expired]);
  async function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget;
    const password = new FormData(form).get("password");
    setBusy(true);
    setError("");
    try {
      await request(
        "/api/admin/auth",
        json("POST", {
          password,
          username: new FormData(form).get("username"),
        }),
      );
      const session = await request<{ authenticated: boolean; role: string }>(
        "/api/admin/auth",
      );
      if (!session.authenticated)
        throw new Error(
          "The administrator session could not be established. Please sign in again.",
        );
      setRole(session.role);
      form.reset();
      setGate("signedIn");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in.");
      form.querySelector("input")?.focus();
    } finally {
      setBusy(false);
    }
  }
  async function logout() {
    await request("/api/admin/auth", { method: "DELETE" });
    setGate("signedOut");
    setError("");
  }
  if (gate === "signedIn")
    return <Workspace role={role} onExpired={expired} onSignOut={logout} />;
  return (
    <div className="wrap spacious sign-in portal-login">
      <p className="eyebrow">Inventory portal</p>
      <h1>
        Administrator
        <br />
        <em>sign-in.</em>
      </h1>
      {gate === "loading" ? (
        <p role="status">Checking access…</p>
      ) : gate === "disabled" ? (
        <p role="status">
          Administrator access requires a configured deployment password.
        </p>
      ) : gate === "error" ? (
        <div role="alert">
          <p>We couldn’t reach the inventory service.</p>
          <button
            className="quiet-link"
            onClick={() => {
              setGate("loading");
              setRetry((v) => v + 1);
            }}
          >
            Retry connection
          </button>
        </div>
      ) : (
        <form onSubmit={login}>
          <label>
            Staff username (optional)
            <input name="username" autoComplete="username" maxLength={50} />
          </label>
          <label>
            Password
            <input
              type="password"
              name="password"
              autoComplete="current-password"
              required
              maxLength={512}
              aria-describedby={error ? "sign-in-error" : undefined}
            />
          </label>
          {error && (
            <p id="sign-in-error" role="alert">
              {error}
            </p>
          )}
          <button className="btn primary" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
      )}
    </div>
  );
}
