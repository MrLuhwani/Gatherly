# Gatherly Implementation Roadmap

## A. Project understanding

Gatherly is a full-stack event discovery, booking, ticketing and management platform. Public visitors browse published events, choose tickets and make guest or account-based bookings. Registered attendees manage their profiles and bookings. Administrators manage the event catalogue, operations and communications.

The major workflows are:

1. An administrator creates organisers, categories, events and ticket types.
2. A visitor finds an event and creates a booking.
3. Gatherly reserves inventory, creates a booking snapshot and initializes payment when needed.
4. Paystack, and later the customer callback, report payment state.
5. Gatherly confirms the booking, issues tickets and sends notifications.
6. Customers retrieve or claim their bookings and tickets.
7. Administrators review operational records and manage cancellations, refunds, enquiries, reviews and content.

The learning goal is to understand a clean modular monolith rather than merely finish features. The two applications should remain understandable to someone familiar with Java-style backend architecture: Next.js is responsible for rendered pages and browser interactions, Express owns HTTP/API and business rules, Prisma maps domain records to PostgreSQL, and external systems are isolated behind services.

## B. Architecture proposal

### Repository and applications

Use one npm-workspaces monorepo:

```text
gatherly/
├── apps/
│   ├── web/
│   └── server/
├── docs/
├── package.json
├── package-lock.json
└── .gitignore
```

- `apps/web`: Next.js 16 App Router, React 19, Tailwind CSS 4, public and protected routes.
- `apps/server`: Express 4, Zod, Prisma 6, PostgreSQL, authentication and external integrations.
- `docs`: architecture, API, lifecycle and deployment documentation.

### Data boundaries

PostgreSQL through Neon is authoritative. Event and ticket prices are copied into booking items and booking totals at creation time. Payment records and payment events preserve provider/audit history. Soft deletion, archival and `Restrict`/`SetNull` relations protect operational and financial history.

Important state pairs remain separate:

- Booking status: `PENDING`, `CONFIRMED`, `CANCELLED`, `EXPIRED`, or `COMPLETED`.
- Payment status: `NONE`, `PENDING`, `PAID`, `FAILED`, `ABANDONED`, `REFUNDED`, or `PARTIALLY_REFUNDED`.

Final enum names can be documented during schema implementation, but state values must not be arbitrary strings.

### Authentication boundaries

Attendee and administrator identity are separate models. Both use JWT credentials in HTTP-only cookies; the frontend does not store or validate secrets. Central `requireUser` and `requireAdmin` middleware protects backend routes. Every account-booking relationship is enforced by the backend.

For cross-origin local or deployed applications, CORS allows only the configured frontend origin and credentials are enabled. Production cookies use `httpOnly`, `secure` and `sameSite: "none"` as appropriate for the deployment topology.

### Payment and inventory boundaries

Booking creation reserves inventory in a database transaction and records a reservation expiry. External calls occur only after database writes are committed. Payment is initialized by the backend with database-derived totals. Paystack webhooks verify the raw body and HMAC signature before state changes.

Browser verification and webhook delivery may arrive in either order. Payment confirmation and ticket issuance must use database-backed, idempotent state transitions. Reservation release is performed by a small endpoint/administrative maintenance path in the initial version; no Redis or queue is required.

### External integrations

- Paystack: paid checkout, verification and webhooks.
- Resend: attendee and administrator notifications.
- Google Sheets: best-effort secondary mirroring after primary database operations.

Email and Sheets failures must be logged and must not roll back successful business transactions.

### Decisions recommended as defaults

- Currency: Nigerian naira with integer kobo throughout; database fields store integer minor units and amounts are converted at Paystack boundaries.
- Reservation window: 15 minutes, configurable by environment variable.
- Public guest retrieval: email plus a short-lived, cryptographically secure one-time token link.
- Review attendance: default to verification when a matching paid or free confirmed booking exists; public guests may submit profile/recommendation reviews only if separately approved by the moderation rules selected in Slice 17.
- Booking reference: a prefixed random 10-12 character public value; never the database ID.
- Ticket code: a separate prefixed random or UUID-derived code.
- Reservation expiry recovery: an API-accessible expiry sweep invoked by a scheduled platform job or operational startup/endpoint, with no queue service in the initial version.

## C. Dependency map

- Repository bootstrap and environment validation precede every feature slice.
- Database foundation and Prisma migrations precede domain services.
- Authentication precedes attendee/admin protected pages.
- Organisers and categories precede event creation.
- Events precede ticket types.
- Ticket types and events precede booking creation.
- Booking creation precedes payment initialization, inventory reservation and attendee history.
- Successful payment and free booking confirmation precede ticket issuance.
- Payment confirmation depends on idempotent booking/payment state transitions.
- Email, Sheets and dashboard metrics depend on successful primary writes.
- Admin event management depends on organiser/category/event/ticket persistence.
- Guest retrieval depends on booking references and secure tokens.
- Attendee booking history depends on account ownership and booking association.
- Exports depend on persisted list data and shared filtering.

Unrelated content areas (blog, gallery, reviews and enquiries) can proceed independently after the monorepo/database foundation and can share common admin shell patterns.

## D. Vertical slice breakdown

### S01 - Monorepo and local development foundation

**Goal:** Run a typed Next.js frontend and Express backend from the root, with health and shared environment validation.

**Why it exists:** Establishes the deployment and learning boundary before feature work.

**Prerequisites:** Node.js 20+, npm and an empty/approved repository.

**Frontend work:**
- Initialize `apps/web` with Next.js 16, React 19 and Tailwind CSS 4.
- Add a minimal public layout and health-status page that calls the API.
- Configure `NEXT_PUBLIC_API_URL`.

**Backend work:**
- Initialize `apps/server` with Express 4 and TypeScript.
- Add Zod environment validation, CORS, cookie parser and JSON parsing.
- Add `GET /health`.
- Add consistent error and async middleware.
- Configure raw-body preservation later rather than parsing webhook JSON globally without a raw-body hook.

**Database work:** None yet; a Neon connection placeholder is validated by environment configuration.

**Integrations:** None.

**Acceptance criteria:**
- Frontend and backend start independently and together.
- `/health` returns application and database-independent health data.
- Frontend can call the backend on configured origins.
- Invalid required environment variables stop startup with understandable errors.

**Tests:** Frontend root render; backend health, CORS and error-handler tests; environment-validation tests.

**Learning concepts:** npm workspaces, Next.js App Router, Express setup, Zod validation, CORS and error middleware.

**Risks and notes:** Package compatibility must be checked during setup; framework versions must not be upgraded casually.

### S02 - Prisma baseline and identity/content foundations

**Goal:** Establish the initial migration and core relational schema.

**Why it exists:** Creates the shared persistence model needed by vertical slices.

**Prerequisites:** S01.

**Frontend work:** Add no feature UI.

**Backend work:**
- Configure the shared Prisma client.
- Add migration scripts and seed infrastructure.
- Implement slug utilities and common ID/timestamp conventions.
- Add seed validation for initial administrator values.

**Database work:**
- Create `AdminUser`, `User`, `EmailVerificationToken`, `PasswordResetToken`, `Organiser`, `EventCategory`, `Event`, `EventImage`, `EventAgendaItem`, `TicketType`, `Booking`, `BookingItem`, `Attendee`, `Ticket`, `Payment`, `PaymentEvent`, `Refund`, `CancellationRequest`, `ContactMessage`, `Review`, `BlogPost`, `GalleryPhoto`, and `AuditLog`.
- Use enums for event format/status, booking/payment/ticket states and moderation/enquiry states.
- Add unique, index and delete-behaviour constraints.
- Preserve historical snapshots on booking items.

**Integrations:** Neon PostgreSQL.

**Acceptance criteria:**
- A migration creates the full intended schema.
- Applying and reversing migration setup in a throwaway database succeeds.
- Seed cannot create a production administrator with missing or insecure values.
- Prisma relation names are explicit and documented.

**Tests:** Schema validation, migration smoke test and representative relation CRUD tests.

**Learning concepts:** Prisma models, migrations, enums, relations, indexes and delete strategy.

**Risks and notes:** Generate migrations as features stabilize rather than treating `db push` as the source of truth.

### S03 - Public event and organiser read model

**Goal:** Display real published events and organiser details in Next.js.

**Why it exists:** Delivers the first complete public data workflow and validates frontend/backend/Prisma integration.

**Prerequisites:** S02.

**Frontend work:**
- Build public shell, event listing and event detail routes.
- Display loading, empty and error states.
- Add category and format indicators.
- Build organiser profile route.
- Use Server Components for initial reads.

**Backend work:**
- Add public category, organiser and event routes.
- Add search, category, format, date and price query parameters.
- Add pagination and sorting.
- Restrict public event reads to published, non-archived events.

**Database work:** Index event title/slug/status/category/organiser/date fields and ticket prices.

**Integrations:** None.

**Acceptance criteria:**
- Published events appear in listings.
- Draft/cancelled/archived events are not public.
- Event detail works through a unique slug.
- Filters and pagination return deterministic data.
- Organiser profiles show only their public event information.

**Tests:** Backend publication filtering and pagination; frontend Server Component rendering; empty/error states.

**Learning concepts:** Server Components, dynamic routes, query parameters and public API filtering.

**Risks and notes:** Deferred slug history is handled in S08-style public URL support or this slice if needed.

### S04 - Administrator authentication and protected shell

**Implementation status:** Complete.

**Goal:** A seeded administrator can log in and access a protected dashboard shell.

**Why it exists:** Establishes secure management access before mutating features.

**Prerequisites:** S02.

**Frontend work:**
- Create admin login route and protected layout.
- Create session verification and logout interactions.
- Add unauthorized/loading states.

**Backend work:**
- Add admin login, logout and `/me` routes.
- Hash seed passwords with bcryptjs.
- Generate and verify JWTs.
- Set secure HTTP-only cookies.
- Add centralized `requireAdmin` middleware and generic login failures.
- Add change-password endpoint.

**Database work:** Seed and update `AdminUser`; add audit log support where password changes are recorded.

**Integrations:** None.

**Acceptance criteria:**
- Only seeded/known administrators can log in.
- No public admin registration exists.
- Cookies are HTTP-only and not exposed to JavaScript.
- Protected routes reject unauthenticated/forged credentials.
- Password change requires the current password and invalidates the new session only as designed.

**Tests:** Password hashing/comparison, login, logout, session verification, unauthorized access and password change.

**Learning concepts:** JWT, HTTP-only cookies, bcrypt, middleware and backend authorization.

**Risks and notes:** CORS exact-origin and cross-site cookie behavior must be verified before deployment.

**Implemented surfaces:**
- Frontend login route: `/admin/login`.
- Protected dashboard: `/admin`.
- API routes: `POST /api/admin/login`, `POST /api/admin/logout`, `GET /api/admin/me`, and `POST /api/admin/change-password`.
- Password storage: bcrypt.
- Session cookie: HTTP-only `gatherly_admin` cookie containing a signed JWT.
- Session invalidation: `passwordVersion` increments on password changes and reseeding.
- Audit record: `ADMIN_PASSWORD_CHANGED` is created after successful password changes.
- Required environment variable: `JWT_SECRET`, with seeded administrator configuration in `ADMIN_SEED_NAME`, `ADMIN_SEED_EMAIL`, and `ADMIN_SEED_PASSWORD`.

### S05 - Organiser and category management

**Implementation status:** Complete.

**Goal:** Administrators create and manage public organiser profiles and categories.

**Why it exists:** Provides the required event taxonomy and publisher records.

**Prerequisites:** S04.

**Frontend work:**
- Build admin list/create/edit pages and public category filtering entry points.
- Add confirmation dialogs for deactivation/deletion.

**Backend work:**
- Add admin category and organiser CRUD endpoints.
- Validate slugs, uniqueness and active state.
- Prevent unsafe deletes; deactivate or restrict when referenced.

**Database work:** Enforce unique organiser/category slugs and restrict deletion with existing events.

**Integrations:** None.

**Acceptance criteria:**
- Admin can create/edit/deactivate categories and organisers.
- Public pages show active categories and public organiser profiles.
- Referenced records are not silently deleted.
- Existing event and booking relationships remain intact.

**Tests:** Slug uniqueness, ownership-free admin authorization, deactivation and protected delete behavior.

**Learning concepts:** CRUD routes, Zod schemas, referential integrity and soft restrictions.

**Risks and notes:** Referenced records must be deactivated rather than deleted. Database foreign keys and API checks both protect event relationships; records can be reactivated from the admin dashboard.

**Implemented surfaces:**
- Admin dashboard: `/admin`, with category and organiser list/create/edit/deactivate/delete controls and a confirmation before status or delete actions.
- Admin API: authenticated `GET`, `POST`, `PUT`, and `DELETE` routes at `/api/admin/categories` and `/api/admin/organisers`.
- Admin forms label this as “Name used in the public URL”; names may include spaces and punctuation and are normalized with the shared `slugify` helper before submission. Values with no URL-safe letters or numbers are rejected, and database uniqueness conflicts return `409`.
- Both categories and organisers have an `isActive` flag. Public category/event and organiser routes omit inactive records.
- Delete requests are rejected when events reference the record; database relations remain `Restrict`.
- Create, update, and delete actions are written to `AuditLog`.
- Migration: `20261211130000_s05_organiser_management`, adding `Organiser.isActive`.
- Verification: server tests and server/web production builds pass. Database integration checks require an isolated `TEST_DATABASE_URL`.

### S06 - Event management and ticket catalog

**Goal:** Administrators create, preview, publish and archive events with ticket types.

**Why it exists:** Builds the operational catalogue that public discovery and bookings consume.

**Prerequisites:** S05.

**Frontend work:**
- Build admin event list/detail/create/edit and preview screens.
- Build ticket-type list and create/edit controls.
- Display publish/archive and status controls.
- Use field-level validation and destructive-action confirmations.

**Backend work:**
- Add admin event and ticket-type endpoints.
- Validate venue/online fields according to event format.
- Implement draft/published/cancelled/archived transitions.
- Prevent public exposure until published.
- Prevent unsafe deletion of events/ticket types with history.

**Database work:**
- Persist event images and agenda items.
- Add ticket capacity/sale windows/minimum/maximum/active fields.
- Record publication timestamps/status and unique slugs.
- Preserve ticket snapshots in historical booking items.

**Integrations:** None.

**Acceptance criteria:**
- Event can be saved as draft, previewed and published.
- Ticket types can be created and adjusted.
- Public event detail is unavailable for unpublished events.
- Archive/cancel actions do not delete bookings or payments.
- Invalid status transitions are rejected.

**Tests:** Event validation, slug behavior, publication rules, ticket validation and archive/deletion rules.

**Learning concepts:** State transitions, nested records, CRUD services and historical snapshots.

**Risks and notes:** Define a slug-history table or redirect approach before final public URL behavior is released.

### S07 - Attendee registration and authentication

**Goal:** Visitors can create and log into attendee accounts safely.

**Why it exists:** Provides account ownership for later booking history and profile features.

**Prerequisites:** S02.

**Frontend work:**
- Build register, login, logout and session-aware navigation.
- Add field/server validation and loading states.

**Backend work:**
- Add register/login/logout/me endpoints.
- Hash passwords and issue HTTP-only attendee JWT cookies.
- Add centralized `requireUser`.
- Add generic login failures.
- Add unverified/verified account state.

**Database work:** The existing `User` model stores attendees with unique email and verification status; no migration is required for this slice.

**Integrations:** Email in later slice; route placeholders must not send before the email service exists.

**Acceptance criteria:**
- Duplicate emails are rejected consistently.
- Password hashes are never returned.
- Authenticated account routes require attendee middleware.
- Admin and attendee identities cannot substitute for each other.

**Tests:** Registration validation, duplicate email, login/logout, password security and role separation.

**Learning concepts:** bcrypt, JWT separation, cookies and role boundaries.

**Risks and notes:** Guest booking remains independent of account authentication.

### S08 - Email verification and password recovery

**Goal:** Attendees can verify email addresses and reset forgotten passwords.

**Why it exists:** Completes account recovery and distinguishes verified accounts.

**Prerequisites:** S07.

**Frontend work:**
- Build verification/result and forgot/reset password routes.
- Ensure reset responses do not reveal account existence.

**Backend work:**
- Create and consume single-use short-lived token hashes.
- Invalidate used/expired tokens.
- Add resend and reset endpoints.
- Delegate rendering/sending to an email service.

**Database work:** Store hashed token representations, expiry and usage fields.

**Integrations:** Resend.

**Acceptance criteria:**
- Verification and reset links work once and expire.
- Raw token values are not stored.
- Password reset invalidates the old credential and used token.
- Public responses do not reveal whether an account exists.

**Tests:** Token expiry/use, reset validation, enumeration resistance and email-service failure isolation.

**Learning concepts:** Secure token handling, cryptographic hashes and transactional email.

**Risks and notes:** Decide whether verification blocks event access or only restricted verified-attendance reviews.

### S09 - Free and guest booking creation

**Goal:** A visitor creates a real guest booking for a free event and receives a reference.

**Why it exists:** Establishes the core event-to-booking workflow without Paystack complexity.

**Prerequisites:** S06.

**Frontend work:**
- Build ticket selection, attendee fields, review and confirmation views.
- Prevent accidental duplicate submission.
- Display availability, quantity limits and calculated totals.

**Backend work:**
- Add Zod-validated `POST /api/bookings`.
- Resolve event/ticket data from the database.
- Calculate integer totals.
- Reserve inventory atomically in a transaction.
- Generate public booking and ticket references.
- Confirm free bookings immediately and issue tickets.
- Optionally associate a logged-in attendee.

**Database work:**
- Create booking/items/attendees/tickets/payment row as appropriate.
- Set reservation expiry and snapshot commercial fields.
- Add uniqueness constraints and state-transition protections.

**Integrations:** No payment provider yet.

**Acceptance criteria:**
- A valid free booking is confirmed and tickets are issued.
- Unavailable or invalid quantities are rejected.
- Pricing comes from database data.
- Concurrent requests cannot oversell inventory.
- Duplicate submission is prevented or deduplicated.

**Tests:** Free booking, invalid event/ticket, limits, totals, concurrent reservations and ticket issuance.

**Learning concepts:** Transactions, atomic updates, snapshots, integer money and idempotency basics.

**Risks and notes:** This slice proves inventory correctness before payment callbacks add concurrency.

### S10 - Booking lifecycle and reservation expiry

**Goal:** Paid/abandoned reservations expire predictably and inventory is released safely.

**Why it exists:** Prevents inventory from remaining reserved indefinitely and implements recovery.

**Prerequisites:** S09.

**Frontend work:** Show pending/expired booking states and allow retry/new checkout where appropriate.

**Backend work:**
- Implement valid booking state transitions.
- Add a safe reservation-release service.
- Add an operational/scheduled expiry sweep endpoint or startup path.
- Prevent late payment callbacks from confirming expired bookings unless a valid reserved transition is defined.

**Database work:** Store reservation expiry and conditional inventory counters.

**Integrations:** The platform scheduler can run HTTP expiry sweep in deployment; no queue dependency.

**Acceptance criteria:**
- Expired pending bookings transition once and release capacity.
- Released inventory is available to a later customer.
- Expiry is not a destructive delete.
- A callback cannot revive an expired reservation without a safe policy.

**Tests:** Expiry boundary, repeated sweeps and concurrent expiry/payment races.

**Learning concepts:** Conditional transitions, scheduled recovery and database-level concurrency.

**Risks and notes:** Reserve for exactly 15 minutes by default or document the configured override.

### S11 - Paid booking and Paystack initialization

**Goal:** Create a paid pending booking and redirect to Paystack-hosted checkout.

**Why it exists:** Connects the trusted booking total to external payment collection.

**Prerequisites:** S09 and S10.

**Frontend work:**
- Extend checkout to handle `paid` bookings.
- Redirect to the authorization URL.
- Show initialization loading/error states and avoid double-submission.

**Backend work:**
- Add payment initialization service and route.
- Recalculate totals or reuse the immutable booking snapshot.
- Convert kobo/naira correctly.
- Create a provider payment record and provider reference.
- Call Paystack through native `fetch`.

**Database work:** Create `Payment` and reservation-linked state.

**Integrations:** Paystack test mode.

**Acceptance criteria:**
- Browser-supplied totals are ignored.
- Initialization stores the correct amount/currency/reference.
- Initialization failure preserves/releases according to policy.
- No tickets are issued before payment.

**Tests:** Initialization amount, reference, provider failure, booking preservation and no premature tickets.

**Learning concepts:** Integration services, native fetch, kobo/minor units and transaction boundaries.

**Risks and notes:** Never hold a Prisma transaction open during Paystack network calls.

### S12 - Payment verification and webhook foundation

**Goal:** Safely verify Paystack callbacks and confirm payments regardless of arrival order.

**Why it exists:** Protects the financial workflow from redirects and duplicate notifications.

**Prerequisites:** S11.

**Frontend work:**
- Build payment callback page.
- Query backend verification.
- Render pending/success/failed states and retry behavior.

**Backend work:**
- Capture raw webhook body before JSON parsing.
- Verify HMAC-SHA512 against `x-paystack-signature`.
- Verify provider reference and amount.
- Add verification endpoint.
- Record all recognized/relevant `PaymentEvent` audit rows.
- Implement atomic payment/booking transition and duplicate protection.

**Database work:** Add unique provider references and conditional state transitions; preserve event payload safely.

**Integrations:** Paystack verification and webhook test mode.

**Acceptance criteria:**
- Invalid signatures return rejection before business writes.
- Callback alone cannot prove success.
- Webhook/callback can arrive in any order.
- Repeated events do not double-charge or double-confirm.
- Payment status and booking status transition deterministically.

**Tests:** Valid/invalid signatures, amount/reference mismatch, callback/webhook races, duplicate deliveries and failed payment.

**Learning concepts:** Raw HTTP bodies, HMAC, idempotency and provider reconciliation.

**Risks and notes:** Capture raw body only on the webhook route; ordinary JSON parsing remains route-local.

### S13 - Ticket issuance, confirmation and booking receipt

**Goal:** Confirm a paid booking once and provide a complete ticket receipt.

**Why it exists:** Completes the customer booking outcome.

**Prerequisites:** S12.

**Frontend work:**
- Build booking confirmation page and printable/digital ticket view.
- Show booking/payment/ticket state and retry information.

**Backend work:**
- Issue one set of tickets only after confirmed booking/payment state.
- Generate unique ticket codes.
- Build public-safe booking/detail responses.
- Add free booking confirmation receipt.

**Database work:** Link tickets to booking items, event, ticket type and attendee; enforce unique ticket codes.

**Integrations:** None before S14 email.

**Acceptance criteria:**
- Exactly one ticket per purchased quantity is issued.
- Duplicate payment confirms no duplicate tickets.
- Confirmation data never exposes internal IDs or unprotected customer records.
- Printable view contains relevant event and ticket details.

**Tests:** Idempotent ticket issuance, quantities, duplicate callbacks and confirmation rendering.

**Learning concepts:** State-dependent side effects and transactional issuance.

**Risks and notes:** QR codes are explicitly deferred.

### S14 - Secure guest booking lookup and cancellation requests

**Goal:** A guest can retrieve a protected booking and request cancellation.

**Why it exists:** Supports bookings made without accounts.

**Prerequisites:** S13.

**Frontend work:**
- Build lookup/claim route, protected result view and cancellation request form.

**Backend work:**
- Generate/verify short-lived booking claim tokens.
- Add claim and safe public booking retrieval endpoints.
- Add cancellation request endpoint.
- Avoid revealing booking existence or private details from public enumeration.

**Database work:** Store hashed claim tokens with expiry/use, cancellation requests and audit rows.

**Integrations:** Resend for claim/cancellation acknowledgement in S16.

**Acceptance criteria:**
- Guessing a reference or database ID does not expose booking data.
- Claim tokens are single-use and expire.
- Cancellation requests do not directly process refunds or alter confirmed state.

**Tests:** Enumeration resistance, token expiry/single-use and cancellation validation.

**Learning concepts:** Public identifiers versus private lookup, token design and rate-limited sensitive endpoints.

**Risks and notes:** The exact lookup mechanism is an open decision but the secure default is email-linked claim.

### S15 - Attendee profile and account booking history

**Goal:** Registered attendees can manage profile data and access only their own bookings/tickets.

**Why it exists:** Completes attendee account behavior and ownership enforcement.

**Prerequisites:** S07 and S13.

**Frontend work:**
- Build account layout, profile and booking/ticket pages.
- Add loading/error/empty states.

**Backend work:**
- Add profile GET/PATCH and account booking/ticket endpoints.
- Enforce ownership on every reference.
- Link eligible guest bookings when securely claimed.

**Database work:** Associate `User` with bookings/attendees/tickets only through constrained, auditable relationships.

**Integrations:** None.

**Acceptance criteria:**
- An attendee cannot retrieve another user's booking by URL or ID.
- Profile updates accept only permitted fields.
- Booking history includes payment and ticket state.
- Claiming a guest booking uses explicit authentication/confirmation.

**Tests:** Profile update, ownership denial, booking history and cross-user access attempts.

**Learning concepts:** Authorization ownership checks and protected route layouts.

**Risks and notes:** Avoid arbitrary user IDs in public URLs.

### S16 - Reusable transactional email

**Goal:** Reliable notifications accompany account, booking and payment workflows.

**Why it exists:** Prevents critical communication gaps without coupling email failures to database success.

**Prerequisites:** S08, S13 and S14.

**Frontend work:** Add delivery status only where a customer-facing retry exists; otherwise no email-specific UI dependency.

**Backend work:**
- Build a dedicated email service and reusable templates.
- Send verification, reset, booking received, payment confirmation, free booking, ticket, cancellation and refund status emails.
- Send relevant admin notifications.
- Persist/log delivery failures without rolling back primary writes.

**Database work:** Add outbound notification/audit data only if needed for operational retry or audit.

**Integrations:** Resend.

**Acceptance criteria:**
- All required scenarios use reusable templates.
- Email failures do not fail successful bookings/payments.
- Payloads contain no secrets or unnecessary sensitive data.
- Development/test can suppress unintended real emails.

**Tests:** Template rendering, mocked successful/failing Resend calls and transaction isolation.

**Learning concepts:** Service abstraction, external-service failure isolation and environment-safe integration.

**Risks and notes:** No queue is required initially; operational retries can be manual or documented.

### S17 - Public content and review/enquiry workflows

**Goal:** Visitors read blog/gallery content and submit reviews/contact messages.

**Why it exists:** Completes required public content and community interactions.

**Prerequisites:** S02 and S04 for admin content controls.

**Frontend work:**
- Build blog list/detail, gallery/lightbox, reviews and contact pages.
- Render only approved reviews and published posts.
- Add safe text/field validation and moderation states.

**Backend work:**
- Add public and admin blog, gallery, review and enquiry endpoints.
- Implement moderation/status workflows.
- Restrict public post/review visibility.
- Send safe confirmation/admin notifications.

**Database work:** Use `BlogPost`, `GalleryPhoto`, `Review` and `ContactMessage`; index/validate slugs and statuses.

**Integrations:** Resend for contact/review notifications in S16 or a later content slice.

**Acceptance criteria:**
- Only published posts and approved reviews are public.
- Blog body uses safe rendering.
- Gallery supports categories/captions/order.
- Enquiry status follows New/Contacted/Resolved.
- Reviews use a 1-5 scale and duplicate abuse is handled sensibly.

**Tests:** Publication/moderation rules, safe rendering, enquiry transitions and review validation.

**Learning concepts:** Content lifecycle, moderation and safe HTML/text rendering.

**Risks and notes:** Uploaded files are excluded; image fields remain URLs.

### S18 - Admin dashboard overview and operational lists

**Goal:** Administrators see meaningful platform metrics and navigable booking/payment/enquiry lists.

**Why it exists:** Converts persisted operations into useful administration.

**Prerequisites:** S06, S09, S13 and S17.

**Frontend work:**
- Build shared protected dashboard layout/navigation.
- Add overview cards, recent records and paginated/filterable tables.
- Add loading, empty and error states.
- Add confirmation dialogs and audit-aware operation feedback.

**Backend work:**
- Add overview and admin list/detail endpoints.
- Implement backend pagination/search/filter/sort.
- Calculate financial metrics only from verified paid payment records.
- Add ownership-safe admin view of attendees, bookings and payments.

**Database work:** Add indexes for booking/payment/event/enquiry list queries.

**Integrations:** None.

**Acceptance criteria:**
- Dashboard metrics match the database.
- Revenue excludes unverified payments and only counts successful paid records per policy.
- Tables never load unlimited browser records.
- Unauthorized users cannot access any admin route.

**Tests:** Aggregation accuracy, pagination, filtering, authorization and protected UI behavior.

**Learning concepts:** Server/client component boundaries, aggregate queries and operational UX.

**Risks and notes:** Charts are optional; use simple tables/cards unless a real need warrants a chart dependency.

### S19 - Admin booking, cancellation and manual refund operations

**Goal:** Administrators manage bookings/cancellations/refunds with audit history.

**Why it exists:** Completes operational post-booking workflows.

**Prerequisites:** S13 and S18.

**Frontend work:**
- Build booking detail/status controls, cancellation queue and refund recording UI.
- Clearly label manual versus provider-executed refund status.

**Backend work:**
- Add booking detail/status update and cancellation/refund endpoints.
- Validate state transitions.
- Record manual refunds without claiming Paystack automation occurred.
- Create audit logs for important changes.
- Send appropriate attendee notifications.

**Database work:** Use `CancellationRequest`, `Refund`, payment status and `AuditLog`.

**Integrations:** Resend for status notifications.

**Acceptance criteria:**
- Invalid booking transitions are rejected.
- Manual refund status requires operational basis and is auditable.
- Refund history survives booking/event archival.
- Administrative changes are visible in audit logs.

**Tests:** State transitions, manual refund validation, audit trails and cancellation notification isolation.

**Learning concepts:** Business state machines, auditability and financial traceability.

**Risks and notes:** Automatic Paystack refunds and partial refunds remain future enhancements.

### S20 - Admin content and contact moderation

**Goal:** Administrators manage blog, gallery, reviews and enquiry records end-to-end.

**Why it exists:** Completes the required admin content surface.

**Prerequisites:** S17 and S18.

**Frontend work:**
- Build admin blog, gallery, review and enquiry CRUD/moderation screens.
- Add publish, approve/hide/delete and status controls.

**Backend work:**
- Add all specified admin content routes.
- Implement safe delete/archival behavior.
- Restrict public visibility based on state.

**Database work:** Update models only where moderation/status fields or audit needs require migrations.

**Integrations:** Resend notifications for enquiries where configured.

**Acceptance criteria:**
- Admin can create/edit/publish/unpublish posts.
- Gallery records have category/caption/display order.
- Reviews can be approved, hidden or removed.
- Enquiry workflow is New/Contacted/Resolved.

**Tests:** CRUD authorization, state validation, public visibility and delete restrictions.

**Learning concepts:** Shared admin patterns and moderation state machines.

**Risks and notes:** No file uploads or external storage is introduced.

### S21 - CSV exports and operational reporting

**Goal:** Administrators export safe CSV records for bookings, attendees, payments and enquiries.

**Why it exists:** Supplies required operational portability and reporting.

**Prerequisites:** S18 and S19.

**Frontend work:** Add export controls and loading/error feedback to relevant admin lists.

**Backend work:**
- Build server-side filtered CSV exports.
- Apply admin authorization.
- Avoid unnecessary password/payment secrets.
- Set download headers and deterministic ordering.

**Database work:** Reuse persisted/filter indexes; no export-only table is required.

**Integrations:** None.

**Acceptance criteria:**
- Exports contain only authorized fields.
- Filters match visible list records.
- CSV does not expose secrets or internal password/payment-sensitive data.
- Large exports are bounded/paginated or streamed safely.

**Tests:** CSV shape, escaping, filter parity and unauthorized access.

**Learning concepts:** Streaming/download responses and least-sensitive data exports.

**Risks and notes:** Spreadsheet formula injection should be guarded by escaping or prefixing user-derived cells.

### S22 - Google Sheets mirroring

**Goal:** Mirror selected authoritative records to configured Google Sheets tabs.

**Why it exists:** Adds operational reporting convenience without making Sheets authoritative.

**Prerequisites:** S13 and S18.

**Frontend work:** No required customer UI.

**Backend work:**
- Add service-account Sheets integration.
- Create/configure tabs and headers.
- Append events, bookings, attendees, payments, enquiries and reviews as scoped.
- Add deduplication keys and logged failures.
- Call mirroring only after primary database commits.

**Database work:** Add external mirror keys/status fields only if needed for retry/deduplication.

**Integrations:** Google service account and `googleapis`.

**Acceptance criteria:**
- Database remains authoritative.
- Sheets failure never rolls back booking/payment/contact operations.
- Duplicate mirroring is prevented or idempotent where practical.
- Missing credentials produce clear startup/log errors without breaking local core operations.

**Tests:** Mock append/create behavior, duplicate records, credential errors and primary-transaction isolation.

**Learning concepts:** External APIs, service accounts and best-effort side effects.

**Risks and notes:** Sheets tab exact scope is an open decision; the suggested default mirrors events/bookings/attendees/payments/enquiries/reviews.

### S23 - Security hardening and abuse protection

**Goal:** Apply cross-cutting protections before release.

**Why it exists:** Ensures security rules are consistent rather than feature-specific.

**Prerequisites:** S01 and all public/auth/write routes.

**Frontend work:** Remove public display of private IDs/secrets and improve retry/error UX.

**Backend work:**
- Audit CORS, cookies and JWT expiry.
- Add lightweight in-memory rate limiting for login, password reset, booking, claim and contact endpoints or document a later provider if deployment constraints require it.
- Audit validation and error response shapes.
- Prevent log leakage and account/booking enumeration.

**Database work:** Review indexes/constraints and sensitive-token hash storage.

**Integrations:** None; no external security platform.

**Acceptance criteria:**
- Sensitive endpoints are rate-limited or have documented equivalent protection.
- Errors do not leak stacks or secrets.
- Every protected route has backend enforcement.
- Security-sensitive environment variables are validated.

**Tests:** Abuse/rate-limit tests, CORS credential tests, authorization matrix and secret/log audit.

**Learning concepts:** Defense in depth and production security.

**Risks and notes:** Lightweight in-memory limiting is process-local and must be re-evaluated for multi-instance deployment.

### S24 - Integration workflows and end-to-end verification

**Goal:** Verify complete workflows across frontend, backend and database using test integrations.

**Why it exists:** Catches cross-layer defects and proves the product is usable.

**Prerequisites:** S13-S23.

**Frontend work:** Add focused end-to-end coverage for public discovery, booking, callbacks and protected admin flows.

**Backend work:** Complete test fixtures and test-only integration harness.

**Database work:** Use disposable databases or isolated schemas; never run tests against production.

**Integrations:** Paystack test mode, mocked Resend and mocked Google Sheets.

**Acceptance criteria:**
- Administrator creates/publishes an event and it appears publicly.
- Free and paid booking scenarios complete.
- Webhook-before-callback and callback-before-webhook both confirm safely.
- Duplicate webhooks issue no duplicates.
- Concurrent booking cannot oversell.
- Failed email/Sheets does not invalidate primary operations.
- Protected ownership/authorization scenarios reject cross-account access.

**Tests:** Full integration suite and selected browser end-to-end tests.

**Learning concepts:** Workflow testing, race conditions and integration isolation.

**Risks and notes:** Never send real payment or customer-email traffic from automated tests.

### S25 - Deployment, operations and documentation

**Goal:** Deploy Gatherly as separate frontend/backend Railway services with Neon and complete operator documentation.

**Why it exists:** Makes the final result demonstrable and teachable.

**Prerequisites:** S24.

**Frontend work:** Configure production build, public API URL and deployment health behavior.

**Backend work:** Configure production health, migrations, seed/bootstrap, CORS and environment validation.

**Database work:** Apply migrations to Neon and run only controlled bootstrap seeds.

**Integrations:** Production/test Paystack credentials, Resend, Google Sheets, Cloudflare DNS and Railway.

**Acceptance criteria:**
- Frontend and backend deploy independently.
- Production migrations and seed behavior are repeatable.
- Paystack webhook URL and callback URL are reachable.
- CORS and secure cross-origin cookies work.
- Health and key smoke workflows pass.
- No secret is committed or exposed publicly.

**Tests:** Deployment smoke tests, migration test, health check and documented rollback/seed checks.

**Learning concepts:** Separate deployments, environment boundaries, DNS and operational debugging.

**Risks and notes:** Cloudflare and Railway configuration may require DNS/SSL propagation and cookie-origin verification.

## E. Milestones

### Milestone 1 - Foundation

Slices: S01-S02

Outcome: The monorepo runs locally, Express has health/error infrastructure, and the complete database model is migrated.

### Milestone 2 - Discoverable catalogue

Slices: S03-S06

Outcome: Administrators manage organisations, categories and events, and visitors discover/publish event details.

### Milestone 3 - Accounts and guest bookings

Slices: S07-S10

Outcome: Attendees authenticate, recovery is available and free/guest bookings reserve and confirm safely.

### Milestone 4 - Paid ticketing

Slices: S11-S16

Outcome: Paystack payments confirm atomically, tickets are issued once and guests/accounts can retrieve bookings; emails operate independently.

### Milestone 5 - Content and operations

Slices: S17-S21

Outcome: Public content, moderation, dashboard reporting, cancellation/refund operations and exports are complete.

### Milestone 6 - Integrations and release

Slices: S22-S25

Outcome: Sheets mirroring, hardening, cross-layer tests and separate production deployments are complete.

## F. Coverage audit

| Specification area | Roadmap coverage |
|---|---|
| Public website and discovery | S03, S17 |
| Event/organiser/category management | S05, S06 |
| Ticket types, booking and inventory | S09, S10, S11 |
| Booking states and references | S09, S10, S13, S14 |
| Ticket issuance | S09, S13 |
| Attendee registration/login/profile | S07, S15 |
| Email verification/password reset | S08 |
| Guest claim/retrieval | S14 |
| Admin authentication/password | S04 |
| Admin authorization and audit | S04, S19, S23 |
| Paystack initialization/verification/webhooks | S11, S12 |
| Payment integrity/idempotency | S12, S13 |
| Refunds/cancellations | S19 |
| Resend notifications | S08, S16 |
| Google Sheets | S22 |
| Blog/gallery/reviews/contact | S17, S20 |
| Admin dashboard | S18 |
| Admin bookings/payments/attendees | S18, S19 |
| CSV exports | S21 |
| Data model and relationships | S02 |
| REST API inventory | S03-S21 |
| Next.js Server/Client boundaries | S01, S03, S18 |
| Express routing/services/middleware | S01, S09-S22 |
| Security/error handling | S01, S12, S23 |
| Testing | S01-S24 |
| Deployment | S25 |
| Documentation | S25 |
| Scope exclusions | Enforced throughout; no Redis, queue, microservices or excluded providers |

## G. Open decisions

The following can use the recommended defaults and do not need to block the first slices:

1. **Reservation duration:** Default 15 minutes, configurable through environment.
2. **Guest retrieval:** Email-plus-one-time-token claim flow.
3. **Review access:** Confirmed bookings qualify as verified attendance; final public-review moderation remains admin-approved.
4. **Reservation expiry execution:** Scheduled HTTP sweep or deployment cron-style invocation, with no queue.
5. **Slug history:** Implement a redirect/old-slug strategy before public event URL changes ship.
6. **Sheets tabs:** Mirror events, bookings, attendees, payments, enquiries and reviews.
7. **Admin roles:** A single administrator role initially with centralized authorization abstraction for future roles.
8. **Refund UI:** Manual operational tracking only; no claim of an automatic provider refund.
9. **Currency:** Nigerian naira integer kobo storage and Paystack conversion.
10. **Rate limiting:** Lightweight first-release protection, implemented only after route audit.

These decisions should remain explicit in code and documentation rather than hidden in defaults.

## H. Definition of project completion

Gatherly is complete when:

- A visitor can discover and open a published event.
- Free and paid bookings work end-to-end.
- Inventory cannot be oversold under concurrent requests.
- Payment callbacks and webhooks arrive safely in either order and issue tickets once.
- Guest retrieval and account ownership protect private data.
- A seeded administrator can manage events, tickets, bookings, content and operational records.
- Email and Sheets failures do not corrupt authoritative database operations.
- CSV exports and dashboard metrics match stored operational state.
- Automated tests cover security, state transitions and major workflows.
- The applications deploy independently and share one Neon PostgreSQL database.
- Documentation explains setup, architecture, database relationships, API contracts, authentication, booking/payment lifecycles, webhook handling and deployment.
- The owner can explain Next.js Server/Client Components, Express middleware/services, Prisma migrations, JWT cookies, database transactions, inventory reservation, webhook idempotency and external-service isolation in practical terms.
