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
type Tab = "categories" | "organisers" | "password";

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
  const [categoryDraft, setCategoryDraft] = useState(emptyCategory);
  const [organiserDraft, setOrganiserDraft] = useState(emptyOrganiser);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [editingOrganiserId, setEditingOrganiserId] = useState<string | null>(null);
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

  useEffect(() => {
    async function verifySession() {
      try {
        const body = await apiRequest<{ admin: Admin }>("/api/admin/me");
        setAdmin(body.admin);
        await Promise.all([loadCategories(), loadOrganisers()]);
      } catch {
        router.replace("/admin/login");
      } finally {
        setLoading(false);
      }
    }
    void verifySession();
  }, [apiRequest, loadCategories, loadOrganisers, router]);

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
              <button type="button" className={tab === "password" ? "active" : ""} onClick={() => setTab("password")}>Password</button>
            </nav>
            <button type="button" className="admin-logout" onClick={logout}>Sign out</button>
          </aside>
          <section className="admin-content">
            <header>
              <p className="admin-kicker">Protected dashboard</p>
              <h1>{tab === "categories" ? "Categories" : tab === "organisers" ? "Organisers" : "Account password"}</h1>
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
