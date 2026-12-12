"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAttendeeSession } from "./attendee-session";

export function PublicNavigation() {
  const { attendee, loading, sessionError, refresh, logout } =
    useAttendeeSession();
  const [logoutError, setLogoutError] = useState("");
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const currentTheme =
      document.documentElement.dataset.theme === "dark" ? "dark" : "light";
    setTheme(currentTheme);
  }, []);

  function toggleTheme() {
    const nextTheme = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = nextTheme;
    document.documentElement.style.colorScheme = nextTheme;
    localStorage.setItem("gatherly-theme", nextTheme);
    setTheme(nextTheme);
  }

  async function signOut() {
    setLogoutError("");
    try {
      await logout();
    } catch (error) {
      setLogoutError(
        error instanceof Error ? error.message : "Unable to sign out.",
      );
    }
  }

  return (
    <nav aria-label="Primary navigation" className="public-navigation">
      <Link href="/">Discover</Link>
      <button
        type="button"
        className="theme-toggle"
        onClick={toggleTheme}
        aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
        title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
      >
        <span aria-hidden="true">{theme === "dark" ? "☀" : "☾"}</span>
      </button>
      {loading ? (
        <span className="navigation-status" aria-live="polite">
          Checking account…
        </span>
      ) : sessionError ? (
        <span className="navigation-account-error" role="status">
          Account unavailable.{" "}
          <button type="button" onClick={() => void refresh()}>
            Retry
          </button>
        </span>
      ) : attendee ? (
        <div className="navigation-account">
          <span className="navigation-greeting">Hi, {attendee.name}</span>
          <button type="button" onClick={() => void signOut()}>
            Sign out
          </button>
          {logoutError ? (
            <span className="navigation-account-error" role="alert">
              {logoutError}
            </span>
          ) : null}
        </div>
      ) : (
        <div className="navigation-account">
          <Link href="/login">Sign in</Link>
          <Link className="navigation-create-account" href="/register">
            Create account
          </Link>
        </div>
      )}
    </nav>
  );
}
