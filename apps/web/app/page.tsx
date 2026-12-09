import Link from "next/link";
import { getCategories, listEvents } from "../lib/api";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const query = new URLSearchParams();
  for (const key of ["search", "category", "format", "date", "price", "sort", "page"]) {
    const value = params[key];
    if (typeof value === "string" && value) query.set(key, value);
  }

  const [{ events, pagination }, { categories }] = await Promise.all([
    listEvents(query),
    getCategories(),
  ]);

  return (
    <main className="public-main">
      <section className="discovery-heading">
        <p className="eyebrow">Find your next gathering</p>
        <h1>Make room for good plans.</h1>
        <p>Find something worth showing up for, and the people behind it.</p>
      </section>

      <form className="event-filters" action="/" method="get">
        <label>
          <span>Search</span>
          <input name="search" defaultValue={typeof params.search === "string" ? params.search : ""} placeholder="Event or organiser" />
        </label>
        <label>
          <span>Category</span>
          <select name="category" defaultValue={typeof params.category === "string" ? params.category : ""}>
            <option value="">All categories</option>
            {categories.map((category) => (
              <option key={category.id} value={category.slug}>{category.name}</option>
            ))}
          </select>
        </label>
        <label>
          <span>Format</span>
          <select name="format" defaultValue={typeof params.format === "string" ? params.format : ""}>
            <option value="">Any format</option>
            <option value="IN_PERSON">In person</option>
            <option value="ONLINE">Online</option>
            <option value="HYBRID">Hybrid</option>
          </select>
        </label>
        <label>
          <span>When</span>
          <select name="date" defaultValue={typeof params.date === "string" ? params.date : ""}>
            <option value="">Any date</option>
            <option value="upcoming">Upcoming</option>
            <option value="past">Past</option>
          </select>
        </label>
        <label>
          <span>Price</span>
          <select name="price" defaultValue={typeof params.price === "string" ? params.price : ""}>
            <option value="">Any price</option>
            <option value="free">Free</option>
            <option value="paid">Paid</option>
          </select>
        </label>
        <button type="submit">Apply</button>
      </form>

      {events.length === 0 ? (
        <section className="empty-state" role="status">
          <span className="empty-mark" aria-hidden="true">g</span>
          <h2>{query.size ? "No events match those filters" : "The calendar is just getting started"}</h2>
          <p>{query.size ? "Try a different search or remove a filter to see more events." : "There are no published events to show just yet. Check back soon, or explore all events again."}</p>
          <Link href="/">Show all events</Link>
        </section>
      ) : (
        <section className="event-grid" aria-label="Published events">
          {events.map((event) => (
            <article className="event-card" key={event.id}>
              <div className="event-card-top">
                <span>{event.category.name}</span>
                <span>{event.format.replaceAll("_", " ")}</span>
              </div>
              <h2><Link href={`/events/${event.slug}`}>{event.title}</Link></h2>
              <p>{event.shortDescription || event.description}</p>
              <dl>
                <div><dt>Date</dt><dd>{formatDate(event.startAt)}</dd></div>
                <div><dt>Place</dt><dd>{event.venueName || "Online"}</dd></div>
              </dl>
              <Link className="event-link" href={`/events/${event.slug}`}>View event <span aria-hidden="true">→</span></Link>
            </article>
          ))}
        </section>
      )}

      {pagination.pageCount > 1 && (
        <nav className="pagination" aria-label="Event pages">
          {pagination.page > 1 && (
            <Link href={`/?${(() => { const next = new URLSearchParams(query); next.set("page", String(pagination.page - 1)); return next.toString(); })()}`}>Previous</Link>
          )}
          <span>Page {pagination.page} of {pagination.pageCount}</span>
          {pagination.page < pagination.pageCount && (
            <Link href={`/?${(() => { const next = new URLSearchParams(query); next.set("page", String(pagination.page + 1)); return next.toString(); })()}`}>Next</Link>
          )}
        </nav>
      )}
    </main>
  );
}
