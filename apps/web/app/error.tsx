"use client";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="error-state" role="alert">
      <span className="empty-mark" aria-hidden="true">g</span>
      <h1>We couldn’t load events</h1>
      <p>The event service couldn’t be reached. Check the connection and try again.</p>
      <button type="button" onClick={reset}>Try again</button>
    </main>
  );
}
