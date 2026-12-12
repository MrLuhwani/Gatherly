"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useAttendeeSession } from "./attendee-session";

function apiUrl() {
  const base = process.env.NEXT_PUBLIC_API_URL;
  if (!base) throw new Error("NEXT_PUBLIC_API_URL is not configured.");
  return base.replace(/\/$/, "");
}

async function post(path: string, body: object) {
  const response = await fetch(`${apiUrl()}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(
      typeof data?.error?.message === "string"
        ? data.error.message
        : "The request could not be completed.",
    );
  }
  return data;
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setStatus("");
    setSubmitting(true);
    try {
      await post("/api/users/password-reset/request", { email });
      setStatus("If an account exists, password reset instructions are on their way.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to send reset instructions.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <RecoveryLayout
      title="Reset your password"
      description="Enter your email and we will send reset instructions if an account matches."
    >
      <form className="auth-form" onSubmit={submit}>
        <label htmlFor="recovery-email">Email address</label>
        <input
          id="recovery-email"
          type="email"
          autoComplete="email"
          maxLength={254}
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        {error ? <p className="auth-error" role="alert">{error}</p> : null}
        {status ? <p className="auth-success" role="status">{status}</p> : null}
        <button type="submit" disabled={submitting}>
          {submitting ? "Sending…" : "Send reset instructions"}
        </button>
      </form>
      <p className="auth-switch"><Link href="/login">Back to sign in</Link></p>
    </RecoveryLayout>
  );
}

export function ResetPasswordPage() {
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setToken(new URL(window.location.href).searchParams.get("token") ?? "");
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setStatus("");
    setSubmitting(true);
    try {
      await post("/api/users/password-reset/confirm", { token, password });
      setStatus("Password updated. You can now sign in.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to reset your password.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <RecoveryLayout
      title="Choose a new password"
      description="Use at least 8 characters. This link can only be used once."
    >
      <form className="auth-form" onSubmit={submit}>
        <label htmlFor="new-password">New password</label>
        <input
          id="new-password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={256}
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        {error ? <p className="auth-error" role="alert">{error}</p> : null}
        {status ? <p className="auth-success" role="status">{status}</p> : null}
        <button type="submit" disabled={submitting || !token}>
          {submitting ? "Updating…" : "Update password"}
        </button>
      </form>
      <p className="auth-switch"><Link href="/login">Back to sign in</Link></p>
    </RecoveryLayout>
  );
}

export function VerifyEmailPage() {
  const [status, setStatus] = useState("Checking your verification link…");
  const [error, setError] = useState("");
  const { attendee, refresh } = useAttendeeSession();

  useEffect(() => {
    const rawToken = new URL(window.location.href).searchParams.get("token") ?? "";
    if (!rawToken) {
      setStatus("");
      setError("This verification link is missing its token.");
      return;
    }
    void post("/api/users/verify-email", { token: rawToken })
      .then(async () => {
        await refresh();
        setStatus("Email verified. You are ready to gather.");
      })
      .catch((caught: unknown) => {
        setStatus("");
        setError(caught instanceof Error ? caught.message : "Verification failed.");
      });
  }, [refresh]);

  async function resend() {
    setError("");
    setStatus("");
    try {
      await post("/api/users/verification/resend", {});
      setStatus("A new verification email has been sent.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to resend verification.");
    }
  }

  return (
    <RecoveryLayout
      title={attendee?.emailVerified ? "Email confirmed" : "Verify your email"}
      description="Email verification helps keep Gatherly accounts secure."
    >
      {status ? <p className="auth-success" role="status">{status}</p> : null}
      {error ? <p className="auth-error" role="alert">{error}</p> : null}
      {attendee && !attendee.emailVerified ? (
        <button className="auth-secondary-button" type="button" onClick={resend}>
          Send a new verification email
        </button>
      ) : null}
      <p className="auth-switch"><Link href="/">Browse upcoming events</Link></p>
    </RecoveryLayout>
  );
}

function RecoveryLayout({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <main className="auth-main">
      <section className="auth-intro" aria-labelledby="recovery-intro-title">
        <span className="auth-mark" aria-hidden="true">g</span>
        <h1 id="recovery-intro-title">Account access, protected.</h1>
      </section>
      <section className="auth-panel" aria-labelledby="recovery-title">
        <h2 id="recovery-title">{title}</h2>
        <p className="auth-panel-description">{description}</p>
        {children}
      </section>
    </main>
  );
}
