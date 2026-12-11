"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { slugify } from "@gatherly/shared";

type Admin = { id: string; name: string; email: string };
type Category = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isActive: boolean;
};
type Organiser = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logoUrl: string | null;
  contactEmail: string | null;
  website: string | null;
  location: string | null;
  isActive: boolean;
};
type TicketType = {
  id: string;
  name: string;
  description: string | null;
  priceMinor: number;
  currency: string;
  quantityAvailable: number;
  quantitySold: number;
  quantityReserved: number;
  saleStartsAt: string | null;
  saleEndsAt: string | null;
  minPerBooking: number;
  maxPerBooking: number;
  isActive: boolean;
};
type EventRecord = {
  id: string;
  title: string;
  slug: string;
  description: string;
  shortDescription: string | null;
  categoryId: string;
  organiserId: string;
  format: "IN_PERSON" | "ONLINE" | "HYBRID";
  status: "DRAFT" | "PUBLISHED" | "CANCELLED" | "COMPLETED" | "ARCHIVED";
  venueName: string | null;
  venueAddress: string | null;
  onlineUrl: string | null;
  startAt: string;
  endAt: string;
  timeZone: string;
  registrationOpensAt: string | null;
  registrationClosesAt: string | null;
  capacity: number | null;
  isFeatured: boolean;
  cancellationPolicy: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  publishedAt: string | null;
  ticketTypes: TicketType[];
  images: Array<{ id: string; url: string; altText: string | null; displayOrder: number }>;
  agendaItems: Array<{ id: string; title: string; description: string | null; startAt: string; endAt: string | null; displayOrder: number }>;
};
type Tab = "categories" | "organisers" | "events" | "password";

const emptyCategory = {
  name: "",
  publicUrlName: "",
  description: "",
  isActive: true,
};

const emptyOrganiser = {
  name: "",
  publicUrlName: "",
  description: "",
  logoUrl: "",
  contactEmail: "",
  website: "",
  location: "",
  isActive: true,
};

const emptyEvent = {
  title: "",
  publicUrlName: "",
  description: "",
  shortDescription: "",
  categoryId: "",
  organiserId: "",
  format: "IN_PERSON" as "IN_PERSON" | "ONLINE" | "HYBRID",
  venueName: "",
  venueAddress: "",
  onlineUrl: "",
  startAt: "",
  endAt: "",
  timeZone: "Africa/Lagos",
  registrationOpensAt: "",
  registrationClosesAt: "",
  capacity: "",
  isFeatured: false,
  cancellationPolicy: "",
  seoTitle: "",
  seoDescription: "",
  images: [] as Array<{ url: string; altText: string; displayOrder: number }>,
  agendaItems: [] as Array<{ title: string; description: string; startAt: string; endAt: string; displayOrder: number }>,
};

const emptyTicket = {
  name: "",
  description: "",
  priceMinor: "0",
  currency: "NGN",
  quantityAvailable: "100",
  saleStartsAt: "",
  saleEndsAt: "",
  minPerBooking: "1",
  maxPerBooking: "10",
  isActive: true,
};

function getPublicUrlName(value: string, fallback: string, maximum: number) {
  const slug = slugify(value.trim() ? value : fallback);
  if (!slug) {
    throw new Error("Enter a public URL name with at least one letter or number.");
  }
  if (slug.length > maximum) {
    throw new Error(`The public URL name must be ${maximum} characters or fewer after formatting.`);
  }
  return slug;
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>("categories");
  const [categories, setCategories] = useState<Category[]>([]);
  const [organisers, setOrganisers] = useState<Organiser[]>([]);
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [categoryDraft, setCategoryDraft] = useState(emptyCategory);
  const [organiserDraft, setOrganiserDraft] = useState(emptyOrganiser);
  const [eventDraft, setEventDraft] = useState(emptyEvent);
  const [ticketDraft, setTicketDraft] = useState(emptyTicket);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [editingOrganiserId, setEditingOrganiserId] = useState<string | null>(null);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [editingTicketId, setEditingTicketId] = useState<string | null>(null);
  const [ticketFormEventId, setTicketFormEventId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const apiRequest = useCallback(async <T,>(path: string, options?: RequestInit): Promise<T> => {
    const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}${path}`, {
      ...options,
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...options?.headers,
      },
    });
    const body = await response.json();
    if (!response.ok) {
      throw new Error(body.error?.message ?? "The request could not be completed.");
    }
    return body as T;
  }, []);

  const loadCategories = useCallback(async () => {
    const body = await apiRequest<{ categories: Category[] }>("/api/admin/categories");
    setCategories(body.categories);
  }, [apiRequest]);

  const loadOrganisers = useCallback(async () => {
    const body = await apiRequest<{ organisers: Organiser[] }>("/api/admin/organisers");
    setOrganisers(body.organisers);
  }, [apiRequest]);

  const loadEvents = useCallback(async () => {
    const body = await apiRequest<{ events: EventRecord[] }>("/api/admin/events");
    setEvents(body.events);
  }, [apiRequest]);

  useEffect(() => {
    async function verifySession() {
      try {
        const body = await apiRequest<{ admin: Admin }>("/api/admin/me");
        setAdmin(body.admin);
        await Promise.all([loadCategories(), loadOrganisers(), loadEvents()]);
      } catch {
        router.replace("/admin/login");
      } finally {
        setLoading(false);
      }
    }
    void verifySession();
  }, [apiRequest, loadCategories, loadOrganisers, loadEvents, router]);

  async function logout() {
    await apiRequest<{ success: boolean }>("/api/admin/logout", { method: "POST" });
    router.replace("/admin/login");
  }

  async function saveCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    try {
      const path = editingCategoryId
        ? `/api/admin/categories/${editingCategoryId}`
        : "/api/admin/categories";
      const { publicUrlName, ...categoryFields } = categoryDraft;
      await apiRequest<{ category: Category }>(path, {
        method: editingCategoryId ? "PUT" : "POST",
        body: JSON.stringify({
          ...categoryFields,
          slug: getPublicUrlName(publicUrlName, categoryDraft.name, 140),
        }),
      });
      setCategoryDraft(emptyCategory);
      setEditingCategoryId(null);
      await loadCategories();
      setMessage(editingCategoryId ? "Category updated." : "Category created.");
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Unable to save category.");
    }
  }

  function editCategory(category: Category) {
    setEditingCategoryId(category.id);
    setCategoryDraft({
      name: category.name,
      publicUrlName: category.slug.replace(/-/g, " "),
      description: category.description ?? "",
      isActive: category.isActive,
    });
  }

  async function deleteCategory(category: Category) {
    if (!window.confirm(`Delete ${category.name}? This cannot be undone.`)) return;
    setMessage("");
    try {
      await apiRequest<{ success: boolean }>(`/api/admin/categories/${category.id}`, {
        method: "DELETE",
      });
      await loadCategories();
      setMessage("Category deleted.");
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Unable to delete category.");
    }
  }

  async function toggleCategory(category: Category) {
    if (!window.confirm(`${category.isActive ? "Deactivate" : "Activate"} ${category.name}?`)) return;
    setMessage("");
    try {
      await apiRequest<{ category: Category }>(`/api/admin/categories/${category.id}`, {
        method: "PUT",
        body: JSON.stringify({ ...category, isActive: !category.isActive }),
      });
      await loadCategories();
      setMessage(category.isActive ? "Category deactivated." : "Category activated.");
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Unable to update category.");
    }
  }

  async function saveOrganiser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    try {
      const path = editingOrganiserId
        ? `/api/admin/organisers/${editingOrganiserId}`
        : "/api/admin/organisers";
      const { publicUrlName, ...organiserFields } = organiserDraft;
      await apiRequest<{ organiser: Organiser }>(path, {
        method: editingOrganiserId ? "PUT" : "POST",
        body: JSON.stringify({
          ...organiserFields,
          slug: getPublicUrlName(publicUrlName, organiserDraft.name, 180),
        }),
      });
      setOrganiserDraft(emptyOrganiser);
      setEditingOrganiserId(null);
      await loadOrganisers();
      setMessage(editingOrganiserId ? "Organiser updated." : "Organiser created.");
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Unable to save organiser.");
    }
  }

  function editOrganiser(organiser: Organiser) {
    setEditingOrganiserId(organiser.id);
    setOrganiserDraft({
      name: organiser.name,
      publicUrlName: organiser.slug.replace(/-/g, " "),
      description: organiser.description ?? "",
      logoUrl: organiser.logoUrl ?? "",
      contactEmail: organiser.contactEmail ?? "",
      website: organiser.website ?? "",
      location: organiser.location ?? "",
      isActive: organiser.isActive,
    });
  }

  async function deleteOrganiser(organiser: Organiser) {
    if (!window.confirm(`Delete ${organiser.name}? This cannot be undone.`)) return;
    setMessage("");
    try {
      await apiRequest<{ success: boolean }>(`/api/admin/organisers/${organiser.id}`, {
        method: "DELETE",
      });
      await loadOrganisers();
      setMessage("Organiser deleted.");
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Unable to delete organiser.");
    }
  }

  async function toggleOrganiser(organiser: Organiser) {
    if (!window.confirm(`${organiser.isActive ? "Deactivate" : "Activate"} ${organiser.name}?`)) return;
    setMessage("");
    try {
      await apiRequest<{ organiser: Organiser }>(`/api/admin/organisers/${organiser.id}`, {
        method: "PUT",
        body: JSON.stringify({ ...organiser, isActive: !organiser.isActive }),
      });
      await loadOrganisers();
      setMessage(organiser.isActive ? "Organiser deactivated." : "Organiser activated.");
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Unable to update organiser.");
    }
  }

  function editEvent(event: EventRecord) {
    setEditingEventId(event.id);
    setEventDraft({
      title: event.title,
      publicUrlName: event.slug.replace(/-/g, " "),
      description: event.description,
      shortDescription: event.shortDescription ?? "",
      categoryId: event.categoryId,
      organiserId: event.organiserId,
      format: event.format,
      venueName: event.venueName ?? "",
      venueAddress: event.venueAddress ?? "",
      onlineUrl: event.onlineUrl ?? "",
      startAt: event.startAt.slice(0, 16),
      endAt: event.endAt.slice(0, 16),
      timeZone: event.timeZone,
      registrationOpensAt: event.registrationOpensAt?.slice(0, 16) ?? "",
      registrationClosesAt: event.registrationClosesAt?.slice(0, 16) ?? "",
      capacity: event.capacity?.toString() ?? "",
      isFeatured: event.isFeatured,
      cancellationPolicy: event.cancellationPolicy ?? "",
      seoTitle: event.seoTitle ?? "",
      seoDescription: event.seoDescription ?? "",
      images: event.images.map((image) => ({
        url: image.url,
        altText: image.altText ?? "",
        displayOrder: image.displayOrder,
      })),
      agendaItems: event.agendaItems.map((item) => ({
        title: item.title,
        description: item.description ?? "",
        startAt: item.startAt.slice(0, 16),
        endAt: item.endAt?.slice(0, 16) ?? "",
        displayOrder: item.displayOrder,
      })),
    });
    setTicketDraft(emptyTicket);
    setEditingTicketId(null);
  }

  async function saveEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    try {
      const path = editingEventId
        ? `/api/admin/events/${editingEventId}`
        : "/api/admin/events";
      const body = {
        title: eventDraft.title,
        slug: getPublicUrlName(eventDraft.publicUrlName, eventDraft.title, 220),
        description: eventDraft.description,
        shortDescription: eventDraft.shortDescription || null,
        categoryId: eventDraft.categoryId,
        organiserId: eventDraft.organiserId,
        format: eventDraft.format,
        venueName: eventDraft.venueName || null,
        venueAddress: eventDraft.venueAddress || null,
        onlineUrl: eventDraft.onlineUrl || null,
        startAt: new Date(eventDraft.startAt).toISOString(),
        endAt: new Date(eventDraft.endAt).toISOString(),
        timeZone: eventDraft.timeZone,
        registrationOpensAt: eventDraft.registrationOpensAt
          ? new Date(eventDraft.registrationOpensAt).toISOString()
          : null,
        registrationClosesAt: eventDraft.registrationClosesAt
          ? new Date(eventDraft.registrationClosesAt).toISOString()
          : null,
        capacity: eventDraft.capacity ? Number(eventDraft.capacity) : null,
        isFeatured: eventDraft.isFeatured,
        cancellationPolicy: eventDraft.cancellationPolicy || null,
        seoTitle: eventDraft.seoTitle || null,
        seoDescription: eventDraft.seoDescription || null,
        images: eventDraft.images.filter((image) => image.url.trim()),
        agendaItems: eventDraft.agendaItems
          .filter((item) => item.title.trim() && item.startAt)
          .map((item) => ({
            ...item,
            startAt: new Date(item.startAt).toISOString(),
            endAt: item.endAt ? new Date(item.endAt).toISOString() : null,
          })),
      };
      await apiRequest<{ event: EventRecord }>(path, {
        method: editingEventId ? "PUT" : "POST",
        body: JSON.stringify(body),
      });
      setEventDraft(emptyEvent);
      setEditingEventId(null);
      await loadEvents();
      setMessage(editingEventId ? "Event updated." : "Event draft created.");
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Unable to save event.");
    }
  }

  async function changeEventStatus(event: EventRecord, status: EventRecord["status"]) {
    const confirmations: Partial<Record<EventRecord["status"], string>> = {
      PUBLISHED: `Publish ${event.title}?`,
      CANCELLED: `Cancel ${event.title}? Existing bookings will be preserved.`,
      COMPLETED: `Mark ${event.title} as completed?`,
      ARCHIVED: `Archive ${event.title}? Existing bookings and payments will be preserved.`,
    };
    if (confirmations[status] && !window.confirm(confirmations[status])) return;
    setMessage("");
    try {
      await apiRequest<{ event: EventRecord }>(`/api/admin/events/${event.id}/status`, {
        method: "POST",
        body: JSON.stringify({ status }),
      });
      await loadEvents();
      setMessage(`Event status changed to ${status.toLowerCase()}.`);
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Unable to change event status.");
    }
  }

  async function deleteEvent(event: EventRecord) {
    if (!window.confirm(`Delete ${event.title}? This cannot be undone.`)) return;
    setMessage("");
    try {
      await apiRequest<{ success: boolean }>(`/api/admin/events/${event.id}`, {
        method: "DELETE",
      });
      await loadEvents();
      setEventDraft(emptyEvent);
      setEditingEventId(null);
      setMessage("Event deleted.");
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Unable to delete event.");
    }
  }

  function openTicketForm(eventId: string) {
    setTicketFormEventId(eventId);
    setEditingTicketId(null);
    setTicketDraft(emptyTicket);
    window.requestAnimationFrame(() => {
      document.getElementById("ticket-form-page")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  }

  function editTicket(ticket: TicketType, eventId: string) {
    setTicketFormEventId(eventId);
    setEditingTicketId(ticket.id);
    setTicketDraft({
      name: ticket.name,
      description: ticket.description ?? "",
      priceMinor: ticket.priceMinor.toString(),
      currency: ticket.currency,
      quantityAvailable: ticket.quantityAvailable.toString(),
      saleStartsAt: ticket.saleStartsAt?.slice(0, 16) ?? "",
      saleEndsAt: ticket.saleEndsAt?.slice(0, 16) ?? "",
      minPerBooking: ticket.minPerBooking.toString(),
      maxPerBooking: ticket.maxPerBooking.toString(),
      isActive: ticket.isActive,
    });
  }

  async function saveTicket(event: FormEvent<HTMLFormElement>, eventId: string) {
    event.preventDefault();
    setMessage("");
    try {
      const path = editingTicketId
        ? `/api/admin/ticket-types/${editingTicketId}`
        : `/api/admin/events/${eventId}/tickets`;
      await apiRequest<{ ticketType: TicketType }>(path, {
        method: editingTicketId ? "PUT" : "POST",
        body: JSON.stringify({
          name: ticketDraft.name,
          description: ticketDraft.description || null,
          priceMinor: Number(ticketDraft.priceMinor),
          currency: ticketDraft.currency,
          quantityAvailable: Number(ticketDraft.quantityAvailable),
          saleStartsAt: ticketDraft.saleStartsAt
            ? new Date(ticketDraft.saleStartsAt).toISOString()
            : null,
          saleEndsAt: ticketDraft.saleEndsAt
            ? new Date(ticketDraft.saleEndsAt).toISOString()
            : null,
          minPerBooking: Number(ticketDraft.minPerBooking),
          maxPerBooking: Number(ticketDraft.maxPerBooking),
          isActive: ticketDraft.isActive,
        }),
      });
      setTicketDraft(emptyTicket);
      setEditingTicketId(null);
      await loadEvents();
      setMessage(editingTicketId ? "Ticket type updated." : "Ticket type created.");
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Unable to save ticket type.");
    }
  }

  async function deleteTicket(ticket: TicketType) {
    if (!window.confirm(`Delete ${ticket.name}? This cannot be undone.`)) return;
    setMessage("");
    try {
      await apiRequest<{ success: boolean }>(`/api/admin/ticket-types/${ticket.id}`, {
        method: "DELETE",
      });
      await loadEvents();
      setTicketDraft(emptyTicket);
      setEditingTicketId(null);
      setMessage("Ticket type deleted.");
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Unable to delete ticket type.");
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    try {
      await apiRequest<{ success: boolean }>("/api/admin/change-password", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword("");
      setNewPassword("");
      setMessage("Password changed. This session stays signed in. On other devices, sign in again with your new password.");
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
              <button type="button" className={tab === "categories" ? "active" : ""} onClick={() => setTab("categories")}>Categories</button>
              <button type="button" className={tab === "organisers" ? "active" : ""} onClick={() => setTab("organisers")}>Organisers</button>
              <button type="button" className={tab === "events" ? "active" : ""} onClick={() => setTab("events")}>Events</button>
              <button type="button" className={tab === "password" ? "active" : ""} onClick={() => setTab("password")}>Password</button>
            </nav>
            <button type="button" className="admin-logout" onClick={logout}>Sign out</button>
          </aside>
          <section className="admin-content">
            <header>
              <h1>{tab === "categories" ? "Categories" : tab === "organisers" ? "Organisers" : tab === "events" ? "Events" : "Account password"}</h1>
              {message ? <p className="admin-message" role="status">{message}</p> : null}
            </header>

            {tab === "categories" ? (
              <div className="management-layout">
                <form className="management-form" onSubmit={saveCategory}>
                  <h2>{editingCategoryId ? "Edit category" : "Create category"}</h2>
                  <label>Name<input value={categoryDraft.name} onChange={(event) => setCategoryDraft({ ...categoryDraft, name: event.target.value })} required maxLength={120} /></label>
                  <label>
                    Name used in the public URL
                    <input value={categoryDraft.publicUrlName} onChange={(event) => setCategoryDraft({ ...categoryDraft, publicUrlName: event.target.value })} placeholder="e.g. Arts & Culture" maxLength={500} />
                    <small>Spaces and punctuation are formatted automatically.</small>
                    <small>Preview: /?category={slugify(categoryDraft.publicUrlName.trim() || categoryDraft.name) || "…"}</small>
                  </label>
                  <label>Description<textarea value={categoryDraft.description} onChange={(event) => setCategoryDraft({ ...categoryDraft, description: event.target.value })} rows={3} maxLength={5000} /></label>
                  <label className="checkbox-row"><input type="checkbox" checked={categoryDraft.isActive} onChange={(event) => setCategoryDraft({ ...categoryDraft, isActive: event.target.checked })} />Active</label>
                  <div className="form-actions">
                    <button type="submit">{editingCategoryId ? "Save changes" : "Create category"}</button>
                    {editingCategoryId ? <button type="button" className="secondary-button" onClick={() => { setEditingCategoryId(null); setCategoryDraft(emptyCategory); }}>Cancel</button> : null}
                  </div>
                </form>
                <div className="management-list">
                  {categories.map((category) => (
                    <article className="management-row" key={category.id}>
                      <div><h3>{category.name}</h3><p>Public URL name: {category.slug}</p></div>
                      <span className={category.isActive ? "status-active" : "status-inactive"}>{category.isActive ? "Active" : "Inactive"}</span>
                      <div className="row-actions">
                        <button type="button" onClick={() => editCategory(category)}>Edit</button>
                        <button type="button" onClick={() => toggleCategory(category)}>{category.isActive ? "Deactivate" : "Activate"}</button>
                        <button type="button" className="danger-button" onClick={() => deleteCategory(category)}>Delete</button>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            ) : null}

            {tab === "organisers" ? (
              <div className="management-layout">
                <form className="management-form" onSubmit={saveOrganiser}>
                  <h2>{editingOrganiserId ? "Edit organiser" : "Create organiser"}</h2>
                  <label>Name<input value={organiserDraft.name} onChange={(event) => setOrganiserDraft({ ...organiserDraft, name: event.target.value })} required maxLength={160} /></label>
                  <label>
                    Name used in the public URL
                    <input value={organiserDraft.publicUrlName} onChange={(event) => setOrganiserDraft({ ...organiserDraft, publicUrlName: event.target.value })} placeholder="e.g. Future Builders" maxLength={500} />
                    <small>Spaces and punctuation are formatted automatically.</small>
                    <small>Preview: /organisers/{slugify(organiserDraft.publicUrlName.trim() || organiserDraft.name) || "…"}</small>
                  </label>
                  <label>Description<textarea value={organiserDraft.description} onChange={(event) => setOrganiserDraft({ ...organiserDraft, description: event.target.value })} rows={3} maxLength={5000} /></label>
                  <label>Logo URL<input type="url" value={organiserDraft.logoUrl} onChange={(event) => setOrganiserDraft({ ...organiserDraft, logoUrl: event.target.value })} maxLength={2048} /></label>
                  <label>Contact email<input type="email" value={organiserDraft.contactEmail} onChange={(event) => setOrganiserDraft({ ...organiserDraft, contactEmail: event.target.value })} maxLength={254} /></label>
                  <label>Website<input type="url" value={organiserDraft.website} onChange={(event) => setOrganiserDraft({ ...organiserDraft, website: event.target.value })} maxLength={2048} /></label>
                  <label>Location<input value={organiserDraft.location} onChange={(event) => setOrganiserDraft({ ...organiserDraft, location: event.target.value })} maxLength={180} /></label>
                  <label className="checkbox-row"><input type="checkbox" checked={organiserDraft.isActive} onChange={(event) => setOrganiserDraft({ ...organiserDraft, isActive: event.target.checked })} />Active</label>
                  <div className="form-actions">
                    <button type="submit">{editingOrganiserId ? "Save changes" : "Create organiser"}</button>
                    {editingOrganiserId ? <button type="button" className="secondary-button" onClick={() => { setEditingOrganiserId(null); setOrganiserDraft(emptyOrganiser); }}>Cancel</button> : null}
                  </div>
                </form>
                <div className="management-list">
                  {organisers.map((organiser) => (
                    <article className="management-row" key={organiser.id}>
                      <div><h3>{organiser.name}</h3><p>Public profile: /organisers/{organiser.slug}{organiser.location ? ` · ${organiser.location}` : ""}</p></div>
                      <span className={organiser.isActive ? "status-active" : "status-inactive"}>{organiser.isActive ? "Active" : "Inactive"}</span>
                      <div className="row-actions">
                        <button type="button" onClick={() => editOrganiser(organiser)}>Edit</button>
                        <button type="button" onClick={() => toggleOrganiser(organiser)}>{organiser.isActive ? "Deactivate" : "Activate"}</button>
                        <button type="button" className="danger-button" onClick={() => deleteOrganiser(organiser)}>Delete</button>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            ) : null}

            {tab === "events" ? (
              <div className="management-layout event-management-layout">
                <form className="management-form event-form" onSubmit={saveEvent}>
                  <h2>{editingEventId ? "Edit event" : "Create event"}</h2>
                  <label>Title<input value={eventDraft.title} onChange={(event) => setEventDraft({ ...eventDraft, title: event.target.value })} required maxLength={200} /></label>
                  <label>Name used in the public URL<input value={eventDraft.publicUrlName} onChange={(event) => setEventDraft({ ...eventDraft, publicUrlName: event.target.value })} placeholder="e.g. Community Design Day" maxLength={500} /><small>Preview: /events/{slugify(eventDraft.publicUrlName.trim() || eventDraft.title) || "…"}</small></label>
                  <label>Description<textarea value={eventDraft.description} onChange={(event) => setEventDraft({ ...eventDraft, description: event.target.value })} required rows={4} /></label>
                  <label>Short description<input value={eventDraft.shortDescription} onChange={(event) => setEventDraft({ ...eventDraft, shortDescription: event.target.value })} maxLength={300} /></label>
                  <div className="event-form-grid">
                    <label>Category<select value={eventDraft.categoryId} onChange={(event) => setEventDraft({ ...eventDraft, categoryId: event.target.value })} required><option value="">Select category</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
                    <label>Organiser<select value={eventDraft.organiserId} onChange={(event) => setEventDraft({ ...eventDraft, organiserId: event.target.value })} required><option value="">Select organiser</option>{organisers.map((organiser) => <option key={organiser.id} value={organiser.id}>{organiser.name}</option>)}</select></label>
                    <label>Format<select value={eventDraft.format} onChange={(event) => setEventDraft({ ...eventDraft, format: event.target.value as "IN_PERSON" | "ONLINE" | "HYBRID" })}><option value="IN_PERSON">In person</option><option value="ONLINE">Online</option><option value="HYBRID">Hybrid</option></select></label>
                    <label>Time zone<input value={eventDraft.timeZone} onChange={(event) => setEventDraft({ ...eventDraft, timeZone: event.target.value })} maxLength={64} /></label>
                  </div>
                  {(eventDraft.format === "IN_PERSON" || eventDraft.format === "HYBRID") ? (
                    <>
                      <label>Venue name<input value={eventDraft.venueName} onChange={(event) => setEventDraft({ ...eventDraft, venueName: event.target.value })} required maxLength={180} /></label>
                      <label>Venue address<textarea value={eventDraft.venueAddress} onChange={(event) => setEventDraft({ ...eventDraft, venueAddress: event.target.value })} required rows={2} /></label>
                    </>
                  ) : null}
                  {(eventDraft.format === "ONLINE" || eventDraft.format === "HYBRID") ? (
                    <label>Online URL<input type="url" value={eventDraft.onlineUrl} onChange={(event) => setEventDraft({ ...eventDraft, onlineUrl: event.target.value })} required /></label>
                  ) : null}
                  <div className="event-form-grid date-time-grid">
                    <label>Starts<input type="datetime-local" value={eventDraft.startAt} onChange={(event) => setEventDraft({ ...eventDraft, startAt: event.target.value })} required /></label>
                    <label>Ends<input type="datetime-local" value={eventDraft.endAt} onChange={(event) => setEventDraft({ ...eventDraft, endAt: event.target.value })} required /></label>
                    <label>Registration opens<input type="datetime-local" value={eventDraft.registrationOpensAt} onChange={(event) => setEventDraft({ ...eventDraft, registrationOpensAt: event.target.value })} /></label>
                    <label>Registration closes<input type="datetime-local" value={eventDraft.registrationClosesAt} onChange={(event) => setEventDraft({ ...eventDraft, registrationClosesAt: event.target.value })} /></label>
                  </div>
                  <label>Capacity<input type="number" min="1" max="1000000" value={eventDraft.capacity} onChange={(event) => setEventDraft({ ...eventDraft, capacity: event.target.value })} /></label>
                  <section className="nested-record-panel">
                    <div className="nested-record-heading"><h3>Event images</h3><button type="button" className="secondary-button" onClick={() => setEventDraft({ ...eventDraft, images: [...eventDraft.images, { url: "", altText: "", displayOrder: eventDraft.images.length }] })}>Add image</button></div>
                    {eventDraft.images.map((image, index) => (
                      <div className="nested-record-row" key={index}>
                        <label>Image URL<input type="url" value={image.url} onChange={(formEvent) => setEventDraft({ ...eventDraft, images: eventDraft.images.map((item, itemIndex) => itemIndex === index ? { ...item, url: formEvent.target.value } : item) })} /></label>
                        <label>Alt text<input value={image.altText} onChange={(formEvent) => setEventDraft({ ...eventDraft, images: eventDraft.images.map((item, itemIndex) => itemIndex === index ? { ...item, altText: formEvent.target.value } : item) })} maxLength={250} /></label>
                        <button type="button" className="danger-button" onClick={() => setEventDraft({ ...eventDraft, images: eventDraft.images.filter((_, itemIndex) => itemIndex !== index) })}>Remove</button>
                      </div>
                    ))}
                  </section>
                  <section className="nested-record-panel">
                    <div className="nested-record-heading"><h3>Agenda</h3><button type="button" className="secondary-button" onClick={() => setEventDraft({ ...eventDraft, agendaItems: [...eventDraft.agendaItems, { title: "", description: "", startAt: "", endAt: "", displayOrder: eventDraft.agendaItems.length }] })}>Add agenda item</button></div>
                    {eventDraft.agendaItems.map((item, index) => (
                      <div className="nested-record-row" key={index}>
                        <label>Title<input value={item.title} onChange={(formEvent) => setEventDraft({ ...eventDraft, agendaItems: eventDraft.agendaItems.map((agenda, agendaIndex) => agendaIndex === index ? { ...agenda, title: formEvent.target.value } : agenda) })} maxLength={180} /></label>
                        <label>Description<input value={item.description} onChange={(formEvent) => setEventDraft({ ...eventDraft, agendaItems: eventDraft.agendaItems.map((agenda, agendaIndex) => agendaIndex === index ? { ...agenda, description: formEvent.target.value } : agenda) })} /></label>
                        <label>Starts<input type="datetime-local" value={item.startAt} onChange={(formEvent) => setEventDraft({ ...eventDraft, agendaItems: eventDraft.agendaItems.map((agenda, agendaIndex) => agendaIndex === index ? { ...agenda, startAt: formEvent.target.value } : agenda) })} /></label>
                        <label>Ends<input type="datetime-local" value={item.endAt} onChange={(formEvent) => setEventDraft({ ...eventDraft, agendaItems: eventDraft.agendaItems.map((agenda, agendaIndex) => agendaIndex === index ? { ...agenda, endAt: formEvent.target.value } : agenda) })} /></label>
                        <button type="button" className="danger-button" onClick={() => setEventDraft({ ...eventDraft, agendaItems: eventDraft.agendaItems.filter((_, agendaIndex) => agendaIndex !== index) })}>Remove</button>
                      </div>
                    ))}
                  </section>
                  <label>Cancellation policy<textarea value={eventDraft.cancellationPolicy} onChange={(event) => setEventDraft({ ...eventDraft, cancellationPolicy: event.target.value })} rows={3} /></label>
                  <label className="checkbox-row"><input type="checkbox" checked={eventDraft.isFeatured} onChange={(event) => setEventDraft({ ...eventDraft, isFeatured: event.target.checked })} />Featured event</label>
                  <div className="form-actions">
                    <button type="submit">{editingEventId ? "Save changes" : "Create draft"}</button>
                    {editingEventId ? <button type="button" className="secondary-button" onClick={() => { setEditingEventId(null); setEventDraft(emptyEvent); setTicketDraft(emptyTicket); setEditingTicketId(null); }}>Cancel</button> : null}
                  </div>
                </form>
                <div className="management-list event-management-list">
                  {ticketFormEventId ? (() => {
                    const selectedEvent = events.find((event) => event.id === ticketFormEventId);
                    if (!selectedEvent) return null;
                    return (
                      <section className="ticket-form-page" id="ticket-form-page">
                        <div className="ticket-form-page-header">
                          <div>
                            <p className="ticket-form-kicker">Ticket management</p>
                            <h2>{selectedEvent.title}</h2>
                          </div>
                          <button type="button" className="secondary-button" onClick={() => { setTicketFormEventId(null); setEditingTicketId(null); setTicketDraft(emptyTicket); }}>Back to events</button>
                        </div>
                        <h3>Existing ticket types</h3>
                        <div className="ticket-list">
                          {selectedEvent.ticketTypes.map((ticket) => (
                            <article className="ticket-row" key={ticket.id}>
                              <div><h3>{ticket.name}</h3><p>{ticket.currency} {(ticket.priceMinor / 100).toFixed(2)} · {ticket.quantityAvailable - ticket.quantitySold - ticket.quantityReserved} remaining</p></div>
                              <span className={ticket.isActive ? "status-active" : "status-inactive"}>{ticket.isActive ? "Active" : "Inactive"}</span>
                              <div className="row-actions"><button type="button" onClick={() => editTicket(ticket, selectedEvent.id)}>Edit</button><button type="button" className="danger-button" onClick={() => void deleteTicket(ticket)}>Delete</button></div>
                            </article>
                          ))}
                        </div>
                        <form className="ticket-form" onSubmit={(formEvent) => void saveTicket(formEvent, selectedEvent.id)}>
                          <h3>{editingTicketId ? "Edit ticket type" : "Create ticket type"}</h3>
                          <label>Name<input value={ticketDraft.name} onChange={(formEvent) => setTicketDraft({ ...ticketDraft, name: formEvent.target.value })} required maxLength={120} /></label>
                          <label>Description<textarea value={ticketDraft.description} onChange={(formEvent) => setTicketDraft({ ...ticketDraft, description: formEvent.target.value })} rows={2} /></label>
                          <div className="event-form-grid">
                            <label>Price in minor units<input type="number" min="0" value={ticketDraft.priceMinor} onChange={(formEvent) => setTicketDraft({ ...ticketDraft, priceMinor: formEvent.target.value })} required /></label>
                            <label>Currency<input value={ticketDraft.currency} onChange={(formEvent) => setTicketDraft({ ...ticketDraft, currency: formEvent.target.value.toUpperCase() })} maxLength={3} required /></label>
                            <label>Quantity available<input type="number" min="1" value={ticketDraft.quantityAvailable} onChange={(formEvent) => setTicketDraft({ ...ticketDraft, quantityAvailable: formEvent.target.value })} required /></label>
                            <label>Minimum per booking<input type="number" min="1" value={ticketDraft.minPerBooking} onChange={(formEvent) => setTicketDraft({ ...ticketDraft, minPerBooking: formEvent.target.value })} required /></label>
                            <label>Maximum per booking<input type="number" min="1" max="100" value={ticketDraft.maxPerBooking} onChange={(formEvent) => setTicketDraft({ ...ticketDraft, maxPerBooking: formEvent.target.value })} required /></label>
                            <label>Sale starts<input type="datetime-local" value={ticketDraft.saleStartsAt} onChange={(formEvent) => setTicketDraft({ ...ticketDraft, saleStartsAt: formEvent.target.value })} /></label>
                            <label>Sale ends<input type="datetime-local" value={ticketDraft.saleEndsAt} onChange={(formEvent) => setTicketDraft({ ...ticketDraft, saleEndsAt: formEvent.target.value })} /></label>
                          </div>
                          <label className="checkbox-row"><input type="checkbox" checked={ticketDraft.isActive} onChange={(formEvent) => setTicketDraft({ ...ticketDraft, isActive: formEvent.target.checked })} />Active</label>
                          <div className="form-actions"><button type="submit">{editingTicketId ? "Save ticket" : "Create ticket"}</button>{editingTicketId ? <button type="button" className="secondary-button" onClick={() => { setEditingTicketId(null); setTicketDraft(emptyTicket); }}>Cancel</button> : null}</div>
                        </form>
                      </section>
                    );
                  })() : (
                    <>
                      {events.map((event) => (
                        <article className="management-row event-row" key={event.id}>
                          <div>
                            <h3>{event.title}</h3>
                            <p>{new Date(event.startAt).toLocaleString()} · {event.format.replace("_", " ").toLowerCase()}</p>
                            <p>Public URL: /events/{event.slug}</p>
                          </div>
                          <span className={event.status === "PUBLISHED" ? "status-active" : "status-inactive"}>{event.status}</span>
                          <div className="row-actions">
                            <button type="button" onClick={() => editEvent(event)}>Edit</button>
                            <button type="button" onClick={() => openTicketForm(event.id)}>Add ticket</button>
                            <button type="button" onClick={() => openTicketForm(event.id)}>Manage tickets</button>
                            {event.status === "DRAFT" ? <button type="button" onClick={() => void changeEventStatus(event, "PUBLISHED")}>Publish</button> : null}
                            {event.status === "PUBLISHED" ? <><button type="button" onClick={() => void changeEventStatus(event, "CANCELLED")}>Cancel</button><button type="button" onClick={() => void changeEventStatus(event, "COMPLETED")}>Complete</button></> : null}
                            {(event.status === "CANCELLED" || event.status === "COMPLETED") ? <button type="button" onClick={() => void changeEventStatus(event, "ARCHIVED")}>Archive</button> : null}
                            {event.status === "PUBLISHED" ? <a className="preview-link" href={`/events/${event.slug}`} target="_blank" rel="noreferrer">Preview</a> : null}
                            <button type="button" className="danger-button" onClick={() => void deleteEvent(event)}>Delete</button>
                          </div>
                        </article>
                      ))}
                    </>
                  )}
                </div>
              </div>
            ) : null}

            {tab === "password" ? (
              <form className="password-panel" onSubmit={changePassword}>
                <div><h2>Change password</h2><p>This device stays signed in. Other devices will need to sign in again with your new password.</p></div>
                <label htmlFor="current-password">Current password</label>
                <input id="current-password" type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required />
                <label htmlFor="new-password">New password</label>
                <input id="new-password" type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} required minLength={16} maxLength={256} />
                <button type="submit">Update password</button>
              </form>
            ) : null}
          </section>
        </div>
      ) : null}
    </main>
  );
}
