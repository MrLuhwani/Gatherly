const apiUrl = process.env.NEXT_PUBLIC_API_URL;

export type EventSummary = {
  id: string;
  title: string;
  slug: string;
  shortDescription: string | null;
  description: string;
  format: "IN_PERSON" | "ONLINE" | "HYBRID";
  status: "PUBLISHED";
  venueName: string | null;
  venueAddress: string | null;
  onlineUrl: string | null;
  startAt: string;
  endAt: string;
  timeZone: string;
  isFeatured: boolean;
  category: { id: string; name: string; slug: string };
  organiser: { id: string; name: string; slug: string };
  images: Array<{ id: string; url: string; altText: string | null }>;
  ticketTypes: Array<{
    id: string;
    name: string;
    description: string | null;
    priceMinor: number;
    currency: string;
    quantityAvailable: number;
    quantitySold: number;
    quantityReserved: number;
    minPerBooking: number;
    maxPerBooking: number;
    isActive: boolean;
  }>;
};

export type Category = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
};

export type Organiser = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logoUrl: string | null;
  contactEmail: string | null;
  website: string | null;
  location: string | null;
  events: EventSummary[];
};

function getApiUrl() {
  if (!apiUrl) {
    throw new Error("NEXT_PUBLIC_API_URL is not configured.");
  }
  return apiUrl.replace(/\/$/, "");
}

async function apiGet<T>(path: string): Promise<T> {
  const response = await fetch(`${getApiUrl()}${path}`, { cache: "no-store" });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const message =
      body && typeof body === "object" && "error" in body
        ? String(body.error && typeof body.error === "object" && "message" in body.error
            ? body.error.message
            : "The API request failed.")
        : `The API responded with status ${response.status}.`;
    throw new Error(message);
  }
  return response.json() as Promise<T>;
}

export function listEvents(searchParams: URLSearchParams) {
  return apiGet<{
    events: EventSummary[];
    pagination: { page: number; pageSize: number; total: number; pageCount: number };
  }>(`/api/public/events${searchParams.size ? `?${searchParams}` : ""}`);
}

export function getCategories() {
  return apiGet<{ categories: Category[] }>("/api/public/categories");
}

export function getEvent(slug: string) {
  return apiGet<{
    event: EventSummary & {
      description: string;
      cancellationPolicy: string | null;
      seoTitle: string | null;
      seoDescription: string | null;
      agendaItems: Array<{ id: string; title: string; description: string | null; startAt: string; endAt: string | null }>;
    };
  }>(`/api/public/events/${encodeURIComponent(slug)}`);
}

export function getOrganiser(slug: string) {
  return apiGet<{ organiser: Organiser }>(
    `/api/public/organisers/${encodeURIComponent(slug)}`,
  );
}

export type CreateBookingInput = {
  eventId: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  idempotencyKey: string;
  items: Array<{ ticketTypeId: string; quantity: number }>;
  attendees: Array<{ name: string; email?: string }>;
};

export type BookingConfirmation = {
  reference: string;
  status: string;
  customerName: string;
  customerEmail: string;
  subtotalMinor: number;
  totalMinor: number;
  currency: string;
  items: Array<{
    id: string;
    ticketNameSnapshot: string;
    unitPriceMinor: number;
    quantity: number;
    lineTotalMinor: number;
  }>;
  tickets: Array<{ code: string; status: string }>;
};

export async function createBooking(input: CreateBookingInput) {
  const response = await fetch(`${getApiUrl()}/api/public/bookings`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Idempotency-Key": input.idempotencyKey,
    },
    credentials: "include",
    body: JSON.stringify(input),
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      body && typeof body === "object" && "error" in body
        ? String(body.error && typeof body.error === "object" && "message" in body.error
            ? body.error.message
            : "The booking could not be created.")
        : "The booking could not be created.";
    throw new Error(message);
  }
  return body as { booking: BookingConfirmation };
}
