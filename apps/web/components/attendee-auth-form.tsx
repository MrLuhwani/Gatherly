"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useAttendeeSession } from "./attendee-session";

export function AttendeeAuthForm({ mode }: { mode: "login" | "register" }) {
  const isRegister = mode === "register";
  const router = useRouter();
  const { login, register } = useAttendeeSession();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      if (isRegister) {
        await register(name, email, password);
      } else {
        await login(email, password);
      }
      router.replace("/");
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : isRegister
            ? "Unable to create your account."
            : "Unable to sign in.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-main">
      <section className="auth-intro" aria-labelledby="auth-intro-title">
        <span className="auth-mark" aria-hidden="true">
          g
        </span>
        <h1 id="auth-intro-title">
          {isRegister ? "Good plans start with good people." : "Your next plan is waiting."}
        </h1>
        <p>
          {isRegister
            ? "Create an account to keep your Gatherly plans together."
            : "Sign in to pick up where your next gathering begins."}
        </p>
        <Link href="/">Browse upcoming events</Link>
      </section>

      <section className="auth-panel" aria-labelledby="auth-title">
        <h2 id="auth-title">{isRegister ? "Create your account" : "Welcome back"}</h2>
        <p className="auth-panel-description">
          {isRegister
            ? "Use your email to get started."
            : "Sign in with the email you registered with."}
        </p>
        <form className="auth-form" onSubmit={submit}>
          {isRegister ? (
            <>
              <label htmlFor="attendee-name">Your name</label>
              <input
                id="attendee-name"
                name="name"
                type="text"
                autoComplete="name"
                minLength={2}
                maxLength={120}
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </>
          ) : null}
          <label htmlFor="attendee-email">Email address</label>
          <input
            id="attendee-email"
            name="email"
            type="email"
            autoComplete="email"
            maxLength={254}
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <label htmlFor="attendee-password">Password</label>
          <input
            id="attendee-password"
            name="password"
            type="password"
            autoComplete={isRegister ? "new-password" : "current-password"}
            minLength={isRegister ? 8 : undefined}
            maxLength={256}
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          {error ? (
            <p className="auth-error" role="alert">
              {error}
            </p>
          ) : null}
          <button type="submit" disabled={submitting}>
            {submitting
              ? isRegister
                ? "Creating account…"
                : "Signing in…"
              : isRegister
                ? "Create account"
                : "Sign in"}
          </button>
          {!isRegister ? (
            <Link className="auth-recovery-link" href="/forgot-password">
                Forgot password?
            </Link>
          ) : null}
        </form>
        <p className="auth-switch">
          {isRegister ? "Already have an account?" : "New to Gatherly?"}{" "}
          <Link href={isRegister ? "/login" : "/register"}>
            {isRegister ? "Sign in" : "Create an account"}
          </Link>
        </p>
      </section>
    </main>
  );
}
