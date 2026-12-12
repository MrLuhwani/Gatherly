import type { Metadata } from "next";
import Link from "next/link";
import { FreeBookingFlow } from "../../../components/free-booking-flow";
import { getEvent } from "../../../lib/api";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  try {
    const { slug } = await params;
    const { event } = await getEvent(slug);
    return {
      title: event.seoTitle || `${event.title} — Gatherly`,
      description: event.seoDescription || event.shortDescription || event.description.slice(0, 200),
    };
  } catch {
    return { title: "Event not found — Gatherly" };
  }
}

export default async function EventPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { event } = await getEvent(slug);

  const start = new Intl.DateTimeFormat("en-NG", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(event.startAt));

  return (
    <main className="detail-main">
      <Link className="back-link" href="/">← Back to events</Link>
      <article className="event-detail">
        <header>
          <div className="detail-badges">
            <span>{event.category.name}</span>
            <span>{event.format.replaceAll("_", " ")}</span>
          </div>
          <h1>{event.title}</h1>
          <p>{event.shortDescription || event.description}</p>
        </header>

        <div className="detail-layout">
          <div className="detail-content">
            <section>
              <p className="detail-label">About this event</p>
              <p className="description">{event.description}</p>
            </section>
            {event.agendaItems.length > 0 && (
              <section>
                <p className="detail-label">Agenda</p>
                <ol className="agenda-list">
                  {event.agendaItems.map((item) => (
                    <li key={item.id}>
                      <time>{new Intl.DateTimeFormat("en-NG", { hour: "numeric", minute: "2-digit" }).format(new Date(item.startAt))}</time>
                      <div><h2>{item.title}</h2>{item.description && <p>{item.description}</p>}</div>
                    </li>
                  ))}
                </ol>
              </section>
            )}
          </div>

          <aside className="detail-sidebar">
            <dl>
              <div><dt>When</dt><dd>{start}</dd></div>
              <div><dt>Where</dt><dd>{event.venueName || "Online"}{event.venueAddress ? ` · ${event.venueAddress}` : ""}</dd></div>
              <div><dt>Organiser</dt><dd><Link href={`/organisers/${event.organiser.slug}`}>{event.organiser.name}</Link></dd></div>
            </dl>
            {event.ticketTypes.map((ticket) => (
              <p className="ticket-price" key={ticket.id}>
                <span>{ticket.name}</span>
                <strong>{ticket.priceMinor === 0 ? "Free" : `${ticket.currency} ${(ticket.priceMinor / 100).toLocaleString("en-NG")}`}</strong>
              </p>
            ))}
            {event.cancellationPolicy && (
              <p className="policy"><strong>Cancellation</strong>{event.cancellationPolicy}</p>
            )}
            <FreeBookingFlow event={event} />
          </aside>
        </div>
      </article>
    </main>
  );
}
