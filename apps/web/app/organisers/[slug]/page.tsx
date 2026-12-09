import type { Metadata } from "next";
import Link from "next/link";
import { getOrganiser } from "../../../lib/api";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  try {
    const { slug } = await params;
    const { organiser } = await getOrganiser(slug);
    return { title: `${organiser.name} — Gatherly`, description: organiser.description || `Public events by ${organiser.name}` };
  } catch {
    return { title: "Organiser not found — Gatherly" };
  }
}

export default async function OrganiserPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { organiser } = await getOrganiser(slug);

  return (
    <main className="detail-main">
      <Link className="back-link" href="/">← Back to events</Link>
      <header className="organiser-heading">
        <p className="eyebrow">Event organiser</p>
        <h1>{organiser.name}</h1>
        {organiser.description && <p>{organiser.description}</p>}
        {organiser.location && <span>{organiser.location}</span>}
      </header>

      <section>
        <p className="detail-label">Published events</p>
        {organiser.events.length === 0 ? (
          <div className="empty-state"><h2>No public events yet</h2><p>This organiser has no published events.</p></div>
        ) : (
          <div className="event-grid">
            {organiser.events.map((event) => (
              <article className="event-card" key={event.id}>
                <div className="event-card-top"><span>{event.category.name}</span><span>{event.format.replaceAll("_", " ")}</span></div>
                <h2><Link href={`/events/${event.slug}`}>{event.title}</Link></h2>
                <p>{event.shortDescription || event.description}</p>
                <Link className="event-link" href={`/events/${event.slug}`}>View event <span aria-hidden="true">→</span></Link>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
