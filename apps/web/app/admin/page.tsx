"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Admin = { id: string; name: string; email: string };

export default function AdminDashboardPage() {
  const router = useRouter();
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  useEffect(() => {
    async function verifySession() {
      try {
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/api/admin/me`,
          { credentials: "include" },
        );
        if (!response.ok) {
          router.replace("/admin/login");
          return;
        }
        const body = await response.json();
        setAdmin(body.admin);
      } catch {
        router.replace("/admin/login");
      } finally {
        setLoading(false);
      }
    }
    void verifySession();
  }, [router]);

  async function logout() {
    await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/admin/logout`, {
      method: "POST",
      credentials: "include",
    });
    router.replace("/admin/login");
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/admin/change-password`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ currentPassword, newPassword }),
        },
      );
      const body = await response.json();
      if (!response.ok) {
        throw new Error(body.error?.message ?? "Unable to change password");
      }
      setCurrentPassword("");
      setNewPassword("");
      setMessage("Password updated. Older sessions are no longer valid.");
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Unable to change password");
    }
  }

  return (
    <main className="admin-dashboard-main">
      {loading ? (
        <div className="admin-loading" role="status">Verifying your session…</div>
      ) : admin ? (
        <div className="admin-dashboard">
          <aside className="admin-sidebar">
            <p className="admin-kicker">Gatherly</p>
            <nav aria-label="Admin navigation">
              <span aria-current="page">Overview</span>
            </nav>
            <button type="button" className="admin-logout" onClick={logout}>Sign out</button>
          </aside>
          <section className="admin-content">
            <header>
              <p className="admin-kicker">Protected dashboard</p>
              <h1>Welcome, {admin.name}</h1>
            </header>
            <form className="password-panel" onSubmit={changePassword}>
              <div>
                <h2>Change password</h2>
                <p>Updating it ends all older sessions.</p>
              </div>
              <label htmlFor="current-password">Current password</label>
              <input
                id="current-password"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                required
              />
              <label htmlFor="new-password">New password</label>
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                required
                minLength={16}
                maxLength={256}
              />
              {message ? <p className="admin-message" role="status">{message}</p> : null}
              <button type="submit">Update password</button>
            </form>
          </section>
        </div>
      ) : null}
    </main>
  );
}
