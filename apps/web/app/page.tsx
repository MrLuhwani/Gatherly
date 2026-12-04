"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { publicEnvironmentSchema } from "@gatherly/shared";

type HealthResponse = {
  status: "ok";
  service: "gatherly-api";
  timestamp: string;
};

type HealthState =
  | { kind: "checking" }
  | { kind: "connected"; checkedAt: string }
  | { kind: "unavailable"; message: string };

function isHealthResponse(value: unknown): value is HealthResponse {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  return (
    "status" in value &&
    value.status === "ok" &&
    "service" in value &&
    value.service === "gatherly-api" &&
    "timestamp" in value &&
    typeof value.timestamp === "string" &&
    !Number.isNaN(Date.parse(value.timestamp))
  );
}

export default function Home() {
  const [health, setHealth] = useState<HealthState>({ kind: "checking" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;

    async function checkHealth() {
      const environment = publicEnvironmentSchema.safeParse({
        NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
      });

      if (!environment.success) {
        setHealth({
          kind: "unavailable",
          message:
            "Set NEXT_PUBLIC_API_URL in apps/web/.env.local to your API origin.",
        });
        return;
      }

      try {
        const endpoint = new URL("/health", environment.data.NEXT_PUBLIC_API_URL);
        const response = await fetch(endpoint, { cache: "no-store" });

        if (!response.ok) {
          throw new Error(`The API responded with status ${response.status}.`);
        }

        const body: unknown = await response.json();
        if (!isHealthResponse(body)) {
          throw new Error("The API returned an unexpected health response.");
        }

        if (active) {
          setHealth({ kind: "connected", checkedAt: body.timestamp });
        }
      } catch (error) {
        if (active) {
          setHealth({
            kind: "unavailable",
            message: error instanceof TypeError
              ? "The API could not be reached. Check that the server is running and the URL is correct."
              : error instanceof Error
                ? error.message
                : "The API request failed.",
          });
        }
      }
    }

    void checkHealth();
    return () => {
      active = false;
    };
  }, [attempt]);

  const statusLabel =
    health.kind === "checking"
      ? "Checking"
      : health.kind === "connected"
        ? "Connected"
        : "Unavailable";

  return (
    <main className="page-shell">
      <header className="site-header">
        <Link className="wordmark" href="/" aria-label="Gatherly home">
          <span className="brand-symbol" aria-hidden="true">g</span>
          <span>gatherly</span>
        </Link>
        <span className="header-note">A place for what brings us together</span>
      </header>

      <section className="welcome" aria-labelledby="welcome-title">
        <div className="welcome-copy">
          <p className="eyebrow">Good things happen together</p>
          <h1 id="welcome-title">
            Make a little
            <br />
            <span>room for plans.</span>
          </h1>
          <p className="welcome-description">
            Find the people, places and moments worth showing up for. Gatherly
            is getting its doors ready.
          </p>
        </div>

        <section className="status-panel" aria-labelledby="status-title">
          <div className="panel-heading">
            <div>
              <p className="panel-kicker">Local setup</p>
              <h2 id="status-title">Connection check</h2>
            </div>
            <span
              className={`status-indicator status-${health.kind}`}
              aria-label={statusLabel}
            />
          </div>

          <div className="service-row">
            <div>
              <h3>Gatherly API</h3>
              <p>Event services</p>
            </div>
            <span className={`status-pill status-pill-${health.kind}`}>
              {statusLabel}
            </span>
          </div>

          {health.kind === "connected" && (
            <p className="status-detail" role="status">
              Last checked{" "}
              {new Date(health.checkedAt).toLocaleTimeString([], {
                hour: "numeric",
                minute: "2-digit",
              })}
            </p>
          )}
          {health.kind === "unavailable" && (
            <p className="status-detail status-error" role="alert">
              {health.message}
            </p>
          )}

          <div className="panel-footer">
            <p>Database checks are intentionally outside this health check.</p>
            <button
              className="retry-button"
              type="button"
              onClick={() => {
                setHealth({ kind: "checking" });
                setAttempt((current) => current + 1);
              }}
              disabled={health.kind === "checking"}
            >
              Check again
            </button>
          </div>
        </section>
      </section>

      <footer className="site-footer">
        <span>Gatherly</span>
        <span>Finding your people starts here.</span>
      </footer>
    </main>
  );
}
