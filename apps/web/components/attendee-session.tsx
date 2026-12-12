"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

export type Attendee = {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
};

type AttendeeSessionValue = {
  attendee: Attendee | null;
  loading: boolean;
  sessionError: string;
  refresh: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
};

const AttendeeSessionContext = createContext<AttendeeSessionValue | null>(null);

function getApiUrl() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  if (!apiUrl) {
    throw new Error("NEXT_PUBLIC_API_URL is not configured.");
  }
  return apiUrl.replace(/\/$/, "");
}

async function responseBody<T>(response: Response): Promise<T> {
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new Error(`The API responded with status ${response.status}.`);
  }

  if (!response.ok) {
    const message =
      typeof body === "object" &&
      body !== null &&
      "error" in body &&
      typeof body.error === "object" &&
      body.error !== null &&
      "message" in body.error
        ? String(body.error.message)
        : `The API responded with status ${response.status}.`;
    throw new Error(message);
  }

  return body as T;
}

async function fetchCurrentAttendee() {
  const response = await fetch(`${getApiUrl()}/api/users/me`, {
    credentials: "include",
    cache: "no-store",
  });
  if (response.status === 401) {
    return null;
  }
  const body = await responseBody<{ user: Attendee }>(response);
  return body.user;
}

export function AttendeeSessionProvider({ children }: { children: ReactNode }) {
  const [attendee, setAttendee] = useState<Attendee | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState("");
  const sessionRevision = useRef(0);

  useEffect(() => {
    let active = true;
    const revision = sessionRevision.current;
    void fetchCurrentAttendee()
      .then((user) => {
        if (active && revision === sessionRevision.current) {
          setAttendee(user);
          setSessionError("");
        }
      })
      .catch((error: unknown) => {
        if (active && revision === sessionRevision.current) {
          setSessionError(
            error instanceof Error
              ? error.message
              : "Unable to load your account.",
          );
        }
      })
      .finally(() => {
        if (active && revision === sessionRevision.current) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const refresh = useCallback(async () => {
    const revision = ++sessionRevision.current;
    setLoading(true);
    try {
      const user = await fetchCurrentAttendee();
      if (revision === sessionRevision.current) {
        setAttendee(user);
        setSessionError("");
      }
    } catch (error) {
      if (revision === sessionRevision.current) {
        setSessionError(
          error instanceof Error
            ? error.message
            : "Unable to load your account.",
        );
      }
    } finally {
      if (revision === sessionRevision.current) {
        setLoading(false);
      }
    }
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const response = await fetch(`${getApiUrl()}/api/users/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ email, password }),
    });
    const body = await responseBody<{ user: Attendee }>(response);
    sessionRevision.current += 1;
    setAttendee(body.user);
    setSessionError("");
    setLoading(false);
  }, []);

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const response = await fetch(`${getApiUrl()}/api/users/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name, email, password }),
      });
      const body = await responseBody<{ user: Attendee }>(response);
      sessionRevision.current += 1;
      setAttendee(body.user);
      setSessionError("");
      setLoading(false);
    },
    [],
  );

  const logout = useCallback(async () => {
    const response = await fetch(`${getApiUrl()}/api/users/logout`, {
      method: "POST",
      credentials: "include",
    });
    await responseBody<{ success: boolean }>(response);
    sessionRevision.current += 1;
    setAttendee(null);
    setSessionError("");
    setLoading(false);
  }, []);

  return (
    <AttendeeSessionContext.Provider
      value={{ attendee, loading, sessionError, refresh, login, register, logout }}
    >
      {children}
    </AttendeeSessionContext.Provider>
  );
}

export function useAttendeeSession() {
  const session = useContext(AttendeeSessionContext);
  if (!session) {
    throw new Error(
      "useAttendeeSession must be used within AttendeeSessionProvider.",
    );
  }
  return session;
}
