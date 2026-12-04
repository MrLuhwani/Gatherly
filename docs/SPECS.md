# GATHERLY — PRODUCT, ENGINEERING & PROJECT SPECIFICATION

**Document type:** Product Requirements + Technical Specification  
**Project name:** Gatherly  
**Project type:** Full-stack event discovery, booking, ticketing and management platform  
**Primary purpose:** Portfolio project and practical codebase familiarisation  
**Intended audience:** AI coding agents, developers and future maintainers  
**Status:** Planning specification — implementation has not started

---

# 1. IMPORTANT INSTRUCTIONS TO THE AI AGENT

You are being given this document as the source of truth for planning a software project called **Gatherly**.

Your immediate responsibility is to analyse this specification and break the entire project into the **thinnest practical vertical slices**.

You are NOT being asked to implement the application yet.

Your first task is to produce a detailed implementation roadmap that the project owner can work through incrementally.

## 1.1 Required immediate deliverable

Produce a development plan containing:

1. A complete list of implementation slices covering the entire specification.
2. A sensible dependency order between slices.
3. The exact scope of each slice.
4. The frontend changes required for each slice.
5. The backend changes required for each slice.
6. The database changes required for each slice.
7. The external integrations required, where applicable.
8. Acceptance criteria for every slice.
9. Testing requirements for every slice.
10. Any risks, dependencies or architectural decisions that need clarification.

Save the roadmap as a Markdown document, preferably:

`docs/IMPLEMENTATION_ROADMAP.md`

Also provide a brief explanation of the overall development strategy.

## 1.2 What counts as a vertical slice?

A vertical slice should implement a small but complete piece of functionality across all necessary layers.

For example:

**Bad breakdown:**
- Build all frontend pages.
- Build all backend endpoints.
- Create the entire database.
- Add authentication at the end.

**Better breakdown:**
- Create an event record through an admin form.
- Persist it through an Express endpoint using Prisma.
- Retrieve the event through the public API.
- Display that event on the public event listing page.

The second example is a vertical slice because it delivers observable functionality across the application.

Do not create slices so large that they require several unrelated features to be implemented together.

Do not make slices artificially small either. A slice should deliver a coherent, testable result.

## 1.3 Planning restrictions

- Do not start writing application code.
- Do not install dependencies.
- Do not generate the Prisma schema yet.
- Do not create all the application folders as a substitute for planning.
- Do not omit features because they appear complicated.
- Do not silently remove features from the specification.
- Do not replace the specified technology stack with your preferred alternatives.
- Do not introduce unnecessary technologies.
- Do not turn the application into a microservices architecture.
- Do not assume the project owner already understands Next.js, React or TypeScript.
- Do not assume that a technically working implementation is automatically understandable to the owner.

If a requirement is ambiguous, document the ambiguity and propose a sensible default. Do not silently make a decision that changes the product or architecture.

The owner should be able to build the application incrementally, understand each feature and eventually explain the architecture without depending on an AI agent.

---

# 2. PROJECT OVERVIEW

## 2.1 What is Gatherly?

Gatherly is an event discovery, booking and management platform.

It allows event organisers and administrators to publish events, manage ticket inventory, receive bookings, collect payments and communicate with attendees.

Visitors can discover events, inspect event information, select tickets, make bookings, pay for tickets and receive confirmation.

Attendees should also have a way to retrieve their bookings and ticket information.

Administrators manage the platform through a protected dashboard.

The platform should support different types of events, including:

- Technology conferences.
- Developer workshops.
- Business events.
- Career development events.
- Bootcamps.
- Training sessions.
- Networking events.
- Entertainment events.
- Community meetups.
- Online events.
- Physical events.
- Hybrid events.

The project is intentionally not restricted to one industry.

## 2.2 Why this project is being built

Gatherly has two equally important objectives.

### Objective A: Become comfortable working with the Thynkcity codebase

The project owner has access to the Thynkcity engineering documentation and intends to become comfortable contributing to its existing codebase.

Thynkcity uses a TypeScript-based monorepo with:

- Next.js 16.
- React 19.
- TypeScript.
- Tailwind CSS 4.
- Express 4.
- Prisma.
- PostgreSQL.
- Neon.
- Zod.
- JWT authentication.
- HTTP-only cookies.
- bcryptjs.
- Paystack.
- Resend.
- Google Sheets API.
- Railway.
- Cloudflare.
- npm workspaces.

The owner already has a foundation in Java backend development, REST APIs, relational databases, SQL, authentication, transactions and backend architecture.

However, the owner is relatively new to:

- JavaScript.
- TypeScript.
- React.
- Next.js.
- Next.js App Router.
- React Server Components.
- Client Components.
- Tailwind CSS.
- Express conventions.
- Prisma.
- The conventions of a professional TypeScript full-stack codebase.

The project must deliberately provide practical exposure to these technologies.

This is not an exercise in building the most sophisticated architecture possible. It is an exercise in becoming comfortable with a real-world architecture and its conventions.

### Objective B: Build a credible portfolio project

Gatherly must also be a genuine, usable full-stack product that can be demonstrated to recruiters and other developers.

It should demonstrate that the owner understands:

- Frontend and backend integration.
- Database modelling.
- REST API design.
- Authentication.
- Authorisation.
- Booking workflows.
- Payment processing.
- Payment verification.
- Webhooks.
- Idempotency.
- Transactional integrity.
- External API integrations.
- Error handling.
- Data validation.
- Admin dashboards.
- Deployment.
- Security.
- Testing.
- Documentation.

The final product should be more than a collection of CRUD endpoints.

It should have meaningful end-to-end workflows.

## 2.3 How success should be measured

There are two measures of success.

**Product success:** Gatherly works as a functional event booking and management platform.

**Learning success:** The owner understands the code and can independently explain, modify and debug its important parts.

An implementation that works but is entirely opaque to the owner is not a successful outcome.

---

# 3. PRODUCT USERS AND ROLES

Gatherly has three principal user categories.

## 3.1 Public visitors

A public visitor does not need an account to browse the website.

Visitors should be able to:

- Browse published events.
- Search for events.
- Filter events.
- View event details.
- View organisers.
- Inspect ticket options.
- Start a booking.
- Submit general enquiries.
- Read blog posts.
- View the gallery.
- Read reviews.
- Submit a review where permitted.

Visitors should not be able to access administrative information or unpublished content.

## 3.2 Attendees / customers

An attendee is someone who has made or intends to make an event booking.

The platform should support both guest booking and registered attendee accounts.

A guest should be able to book without first creating an account.

A registered attendee should be able to:

- Register an account.
- Log in.
- Log out.
- View their profile.
- Update permitted profile information.
- View their booking history.
- View individual booking details.
- See payment status.
- Access ticket information.
- Retrieve booking references.
- View event information associated with their bookings.
- Request cancellation or assistance.
- Submit reviews for events they attended, subject to the review rules.

A guest should receive a booking reference and confirmation email that allow them to retrieve their booking through an appropriately protected lookup or claim flow.

Do not expose booking information merely because someone knows an order ID.

Guest booking must remain possible even when attendee account functionality exists.

## 3.3 Administrators

Administrators have access to the management dashboard.

An administrator should be able to:

- Authenticate.
- View platform statistics.
- Create events.
- Edit events.
- Publish and unpublish events.
- Archive events.
- Manage organisers.
- Create ticket types.
- Configure ticket prices.
- Manage ticket availability.
- View bookings.
- View booking details.
- View attendees.
- Search and filter bookings.
- View payment records.
- Track payment statuses.
- Manage cancellation requests.
- Manage enquiries.
- Manage reviews.
- Publish and edit blog posts.
- Manage gallery content.
- View reports.
- Export relevant records.
- Manage their own password.
- Log out.

There should be no public administrator registration page.

Initial administrator accounts should be created through a controlled seed/bootstrap process.

## 3.4 Organisers

Organisers represent the people, businesses or organisations responsible for events.

An organiser should have a profile containing:

- Name.
- Description.
- Logo or profile image URL.
- Contact email.
- Website.
- Social links.
- Location.
- Other relevant public information.

Events should be associated with an organiser.

For the initial version, administrators manage organiser records and events.

Do not introduce a complicated multi-tenant organiser portal unless it is explicitly proposed as a later enhancement.

The data model should not prevent adding organiser accounts and permissions in the future.

---

# 4. PRODUCT SCOPE AND FEATURES

The following features constitute the intended product scope.

Do not omit any of them when creating the roadmap.

## 4.1 Public website

Build a public-facing website with a consistent navigation system, footer and responsive layout.

Required pages:

- Home.
- Events listing.
- Event details.
- Event category listing or filtering.
- Organiser profile.
- About.
- Contact.
- Blog listing.
- Blog article details.
- Gallery.
- Reviews.
- Login.
- Attendee registration.
- Booking checkout.
- Booking confirmation.
- Payment callback/result.
- Booking lookup or retrieval.
- Attendee account dashboard.
- Attendee profile.

### Home page

The homepage should contain:

- Hero section.
- Search or event discovery entry point.
- Featured events.
- Upcoming events.
- Event category sections.
- Popular or recommended events.
- Organiser or platform introduction.
- Testimonials or reviews.
- Blog preview.
- Call-to-action sections.
- Footer.

Content that changes regularly should be retrieved from the backend where appropriate.

### Event discovery page

The events listing should support:

- Event cards.
- Event title.
- Cover image.
- Category.
- Date.
- Location or online indicator.
- Starting ticket price.
- Event status.
- Search by title or keyword.
- Category filtering.
- Date filtering.
- Price filtering where appropriate.
- Physical, online and hybrid filtering.
- Pagination.
- Empty states.
- Loading states.
- Error states.

Only published and publicly visible events should appear.

### Event detail page

Every event should have a dedicated dynamic route based on its slug.

The page should display:

- Event title.
- Event description.
- Cover image.
- Additional event images where available.
- Event category.
- Organiser information.
- Event date.
- Start and end time.
- Time zone.
- Venue or online meeting information.
- Event format.
- Ticket types.
- Ticket prices.
- Ticket availability.
- Registration deadline.
- Event schedule or agenda.
- Event requirements or additional information.
- Cancellation/refund policy information.
- Related events.
- Booking call to action.

The event page must not rely on hardcoded event information.

It should retrieve event data from the Express API.

### Event slug behaviour

Use readable slugs for public event URLs.

Examples:

- `/events/lagos-developer-conference`
- `/events/ai-for-business-workshop`

Slugs must be unique.

If an event slug changes, avoid unnecessarily breaking previously shared links. Plan a redirect or equivalent old-slug resolution strategy.

---

## 4.2 Event management

Administrators should be able to manage the event catalogue.

An event should support:

- Title.
- Slug.
- Short description.
- Full description.
- Cover image URL.
- Additional image URLs where required.
- Category.
- Organiser.
- Event format.
- Physical venue details.
- Online event details.
- Start date and time.
- End date and time.
- Time zone.
- Registration opening date.
- Registration closing date.
- Event capacity.
- Publication status.
- Featured status.
- Agenda or schedule.
- Terms and conditions.
- Cancellation policy.
- SEO title.
- SEO description.
- Creation timestamp.
- Updated timestamp.

Event formats:

- Physical.
- Online.
- Hybrid.

Event publication states should be clearly modelled. Suggested states:

- Draft.
- Published.
- Cancelled.
- Archived.

Do not confuse publication status with event lifecycle status.

For example, a published event may be upcoming, ongoing or completed based on its dates.

Administrators should be able to preview an event before publication.

An unpublished event must not be publicly bookable.

An event should not be deleted casually when it has existing bookings or payment history. Prefer archiving or restricting deletion.

---

## 4.3 Event categories

The platform should support event categories.

Examples:

- Technology.
- Business.
- Education.
- Career.
- Entertainment.
- Networking.
- Community.
- Workshops.
- Conferences.

Administrators should be able to:

- Create categories.
- Edit categories.
- Set category names.
- Set category descriptions.
- Set category slugs.
- Activate or deactivate categories.

Category changes must not unexpectedly destroy historical booking information.

---

## 4.4 Organiser management

Administrators should be able to create and manage organiser profiles.

Organiser information should appear on associated public event pages.

An organiser may have multiple events.

An event should belong to an organiser.

Do not duplicate organiser information unnecessarily across every event.

---

# 5. TICKETING, BOOKINGS AND ORDERS

This is a core subsystem.

The system must distinguish between:

- An event.
- A ticket type.
- A booking/order.
- The individual attendees included in a booking.
- A payment transaction.
- A ticket issued after successful confirmation.

These concepts should not be collapsed into one database record.

## 5.1 Ticket types

An event may have multiple ticket types.

Examples:

- Free.
- Regular.
- Early Bird.
- VIP.
- Student.
- Group Ticket.

A ticket type should support:

- Event association.
- Name.
- Description.
- Price.
- Currency.
- Quantity available.
- Quantity sold or reserved, according to the inventory design.
- Sale start time.
- Sale end time.
- Maximum tickets per booking.
- Minimum tickets per booking where applicable.
- Active/inactive state.

An event may have multiple ticket types with different prices and availability.

Administrators should be able to create, update and deactivate ticket types.

Do not allow changes to ticket pricing to rewrite historical order amounts.

## 5.2 Booking/order creation

A customer should be able to:

1. Open an event.
2. Select a ticket type.
3. Select the quantity.
4. Enter the primary booking contact details.
5. Provide attendee details where required.
6. Review the booking.
7. See the calculated total.
8. Confirm the booking.
9. Proceed to payment if payment is required.

The booking form should collect appropriate information:

- Full name.
- Email.
- Phone number.
- Selected event.
- Selected ticket type.
- Ticket quantity.
- Attendee names where applicable.
- Additional booking notes where relevant.
- Optional attendee account association.

Support one booking containing multiple tickets.

A booking is the commercial transaction/order, not simply an attendee record.

## 5.3 Booking/order states

Use explicit business states.

Suggested booking statuses:

- Pending.
- Confirmed.
- Cancelled.
- Expired.
- Completed.

Suggested payment statuses:

- None.
- Pending.
- Paid.
- Failed.
- Abandoned.
- Refunded.
- Partially refunded, if partial refunds are later supported.

Do not combine booking status and payment status into one field.

A booking can be pending while payment is pending.

A booking can also be confirmed while its payment status is none, if it is a free booking.

The application must define valid state transitions and prevent invalid transitions.

## 5.4 Ticket inventory and capacity

Inventory correctness is important.

The system must prevent customers from purchasing more tickets than are available.

The implementation plan must account for concurrent booking attempts.

A naive implementation that reads available capacity, checks it in application code and then creates an order without atomic protection is insufficient.

The architecture should provide a safe inventory reservation strategy.

Recommended approach:

- Reserve ticket capacity when an eligible order is created.
- Record reservation expiry.
- Ensure expired pending reservations can be released.
- Confirm reservations after successful payment.
- Release reservations after failed or expired bookings.
- Ensure duplicate callbacks cannot reserve or sell tickets twice.
- Use database transactions and atomic conditional updates where appropriate.

The roadmap must include a deliberate approach for reservation expiry and recovery.

Do not introduce Redis, BullMQ or another queue just to solve this initial requirement.

Use the existing stack unless a genuine technical limitation is demonstrated.

## 5.5 Booking reference

Every booking must receive a unique, non-guessable public reference.

The reference should be suitable for:

- Confirmation emails.
- Customer support.
- Booking lookup.
- Payment reconciliation.

Do not expose internal database IDs as the only public booking identifier.

## 5.6 Ticket issuance

After successful booking confirmation:

- Issue the appropriate ticket records.
- Associate tickets with the booking.
- Associate tickets with the relevant event and ticket type.
- Give each ticket a unique reference or code.
- Make ticket details available to the attendee.
- Include ticket information in the confirmation email where appropriate.

The system should support multiple tickets in one booking.

The initial version should provide a digital ticket view or printable ticket representation.

QR-code generation and venue check-in scanning are optional future enhancements, not reasons to delay the core booking flow.

## 5.7 Booking management

Attendees should be able to:

- View their bookings.
- View individual booking details.
- View booking status.
- View payment status.
- View ticket details.
- Retrieve confirmation information.

Administrators should be able to:

- View all bookings.
- Search by booking reference.
- Search by customer email.
- Filter by event.
- Filter by booking status.
- Filter by payment status.
- Filter by date.
- View booking details.
- View associated attendees and tickets.
- Update permitted operational statuses.
- Review cancellation requests.
- Export booking information.

Administrative changes must be auditable where they affect important booking or financial information.

---

# 6. ATTENDEE AUTHENTICATION AND ACCOUNTS

Authentication is required for both administrative users and attendee accounts.

However, the two user types have different permissions and should not accidentally share unrestricted access.

## 6.1 Attendee registration

Allow customers to create an account using:

- Name.
- Email.
- Password.
- Phone number where appropriate.

Requirements:

- Validate all inputs.
- Ensure email uniqueness.
- Hash passwords using bcryptjs.
- Never store plaintext passwords.
- Provide useful validation errors.
- Prevent duplicate account creation.
- Do not expose password hashes in API responses.

The guest checkout flow must still work independently of account registration.

## 6.2 Attendee login

Implement:

- Login.
- Logout.
- Session verification.
- Protected attendee endpoints.
- Protected account pages.

Use JWT-based authentication stored in an HTTP-only cookie.

The browser must not be responsible for securely storing or validating authentication secrets.

## 6.3 Attendee profile

Allow authenticated attendees to:

- View profile information.
- Update permitted profile fields.
- View account-associated bookings.
- Access their tickets.

An attendee must never be able to access another attendee's bookings by changing a URL or supplying another user's ID.

The backend must enforce ownership.

## 6.4 Guest booking ownership and claiming

Guest bookings should be associated with their contact email.

The platform should provide a secure mechanism for a guest to retrieve or claim a booking.

Do not rely on an unprotected booking ID or email address alone.

A one-time verification mechanism may be used.

The agent should propose the simplest secure design compatible with the specified stack.

## 6.5 Password reset

Implement a password recovery process for attendee accounts.

Expected flow:

1. Customer requests a password reset.
2. Backend generates a cryptographically secure, short-lived reset token.
3. Store only a safe representation of the token.
4. Send a reset link through Resend.
5. Customer submits a new password.
6. Backend validates token expiry and usage.
7. Password is updated.
8. Reset token is invalidated.

Avoid revealing whether an email address exists in the system through password-reset responses.

## 6.6 Email verification

Support verification of attendee email addresses.

Verification should use a short-lived, single-use token.

The product should clearly distinguish an unverified account from a verified account.

The owner and agent should decide which attendee actions require verification, without unnecessarily blocking guest bookings.

---

# 7. ADMIN AUTHENTICATION AND AUTHORISATION

The admin dashboard must be protected.

## 7.1 Administrator bootstrap

There must be no public administrator sign-up route.

Create initial admin accounts using a seed script and environment variables.

Use bcryptjs for password hashing.

Never include a default production password or a hardcoded secret.

## 7.2 Admin login

Implement:

- Login page.
- Login API endpoint.
- Password comparison.
- JWT generation.
- HTTP-only cookie.
- Session verification.
- Logout.
- Protected backend routes.
- Protected frontend routes.

Use a generic authentication failure response rather than revealing whether the email or password was incorrect.

## 7.3 Admin permissions

For the first version, a single administrator role is acceptable.

However, implement authorisation centrally so that future roles can be introduced without rewriting every endpoint.

The system should distinguish administrative permissions from attendee permissions.

Do not rely on frontend route protection as the actual security boundary.

The Express backend must enforce authentication and authorisation.

## 7.4 Cookie configuration

Follow secure cookie practices.

Production:

- `httpOnly: true`
- `secure: true`
- `sameSite: "none"` where separate frontend/backend origins require cross-site cookies.
- Appropriate cookie path and expiry.

Local development:

- `httpOnly: true`
- `secure: false`
- `sameSite: "lax"` where appropriate.

Configure CORS with the exact allowed frontend origin and credentials enabled.

Never use wildcard CORS origins together with credentialed requests.

The frontend API client must include credentials on requests that need cookies.

## 7.5 Change password

Administrators should have a password-change capability.

Require the current password and validate the new password.

Password reset for administrators may initially be handled through a controlled operational process, but the design should not prevent adding a secure recovery workflow later.

---

# 8. PAYMENT SYSTEM

Use Paystack for ticket payments.

The system must support free and paid bookings.

## 8.1 Payment principles

- Paystack handles the hosted checkout.
- Gatherly never collects or stores card details.
- Payment initialization happens on the backend.
- The backend determines the amount.
- The browser cannot decide the authoritative payment amount.
- The backend verifies transactions with Paystack.
- Webhooks are verified before processing.
- Payment processing must be idempotent.
- Payment history must be preserved.
- A browser redirect alone must never be treated as proof of payment.

## 8.2 Payment initialization

Expected flow:

1. Customer submits a booking.
2. Backend validates the event and ticket selection.
3. Backend calculates the total from trusted database prices.
4. Backend creates a pending booking.
5. Backend creates or records a payment reference.
6. Backend calls Paystack's transaction initialization endpoint using native `fetch`.
7. Backend returns the authorization URL.
8. Frontend redirects the customer to Paystack hosted checkout.

Do not trust a price supplied by the browser.

## 8.3 Amount handling

Paystack uses kobo for naira transactions.

Use integer monetary values wherever possible.

The system must have an explicit currency strategy.

For Nigerian naira:

- Store and calculate money using integer minor units or a consistently defined integer representation.
- Convert to Paystack's required kobo representation correctly.
- Never use floating-point arithmetic for financial calculations.
- Make currency explicit on ticket types and orders.
- Preserve the exact amount agreed at booking time.

The owner should be able to understand the difference between naira and kobo in the implementation.

## 8.4 Payment verification

Expose a backend verification endpoint.

The payment callback page should:

- Read the payment reference from the URL.
- Ask the backend to verify the transaction.
- Display pending, successful or failed states.
- Handle delayed verification.
- Avoid declaring success based only on a redirect.
- Allow a customer to retry checking the result.

The backend must contact Paystack to verify the reference and transaction status.

## 8.5 Webhook processing

Expose a Paystack webhook endpoint.

Requirements:

- Capture the original raw HTTP request body.
- Verify the `x-paystack-signature` header.
- Use HMAC-SHA512 with the Paystack secret key.
- Compare the signature safely.
- Reject invalid signatures before touching business state.
- Process only recognised and relevant events.
- Verify the payment reference and amount against the expected order.
- Persist payment events for audit purposes.
- Make duplicate webhook deliveries safe.
- Handle webhook retries.
- Handle browser verification and webhook arrival in either order.

Do not reconstruct the raw body using `JSON.stringify(req.body)` for signature verification.

Express middleware ordering is important. The raw body must be preserved before ordinary JSON parsing changes the representation.

## 8.6 Idempotency and concurrency

A payment may be reported through both:

- The customer-facing verification endpoint.
- The Paystack webhook.

Either may arrive first.

The system must ensure that the booking is confirmed and its tickets are issued only once.

Use database-backed state transitions and appropriate transactional protections.

Do not assume that checking `paymentStatus === "paid"` in application code alone protects every possible concurrent race.

The agent must identify and document the required database-level protections.

## 8.7 Payment records

Maintain a payment audit trail.

Suggested payment record information:

- Booking association.
- Provider.
- Payment reference.
- Amount.
- Currency.
- Status.
- Payment method where available.
- Provider transaction ID.
- Event type.
- Raw or safely retained provider payload.
- Created timestamp.
- Updated timestamp.

Sensitive information must not be logged or stored unnecessarily.

Payment audit records must survive deletion or archival of related operational records where required for financial traceability.

## 8.8 Failed and abandoned payments

If payment initialization fails:

- Do not mark the booking paid.
- Preserve the pending booking or release its reservation according to the defined policy.
- Return a useful retryable error.
- Do not lose the booking information.

If payment fails or is abandoned:

- Update the payment state appropriately.
- Do not issue confirmed tickets.
- Release inventory according to the booking reservation policy.
- Allow the customer to understand what happened.

## 8.9 Refunds and cancellations

The initial version must support cancellation requests and refund tracking.

The initial version does not need to automate Paystack refunds.

Administrators can process refunds manually through the Paystack dashboard and record the outcome in Gatherly.

Do not mark a payment as refunded without a verified operational basis.

Preserve the payment audit trail.

Partial refunds may be considered a later enhancement.

---

# 9. EMAIL AND NOTIFICATIONS

Use Resend for transactional email.

Create a dedicated email service rather than calling Resend directly from individual route handlers.

Required email scenarios:

### Attendee emails

- Account verification.
- Password reset.
- Booking received.
- Payment confirmation.
- Free booking confirmation.
- Ticket confirmation.
- Booking cancellation acknowledgement.
- Refund status update where applicable.
- Event update or cancellation notification.

### Administrator emails

- New booking notification.
- Successful payment notification where useful.
- New enquiry notification.
- Cancellation request notification.
- Important operational notifications.

Emails should contain relevant information, such as:

- Customer name.
- Event name.
- Booking reference.
- Ticket details.
- Amount paid.
- Payment status.
- Event date.
- Relevant links.

Use reusable email templates.

Email delivery failure must not invalidate a successful database transaction.

External email failures should be logged and handled without incorrectly reporting that the booking failed.

Do not expose API keys or private information in email templates.

---

# 10. GOOGLE SHEETS INTEGRATION

Use the `googleapis` package to mirror selected operational records to Google Sheets.

The database remains the authoritative source of truth.

Google Sheets is a secondary reporting and operational convenience.

Suggested tabs:

- Events.
- Bookings.
- Attendees.
- Payments.
- Enquiries.
- Reviews.

The exact set of tabs should be decided during planning.

The integration should:

- Authenticate using a Google service account.
- Read credentials from environment variables.
- Support a configured spreadsheet ID.
- Ensure the service account has Editor access.
- Create missing tabs where appropriate.
- Add headers where appropriate.
- Append relevant records.
- Avoid duplicate rows where practical.
- Log failures.

A failed Sheets write must not cause a successful booking to be rolled back.

Do not make Google Sheets a prerequisite for booking creation or payment confirmation.

The database is authoritative.

---

# 11. BLOG, GALLERY, REVIEWS AND ENQUIRIES

These features are part of the complete product scope.

## 11.1 Blog

Public pages:

- Blog listing.
- Blog detail.

Administrators should be able to:

- Create posts.
- Edit posts.
- Delete posts where safe.
- Publish posts.
- Unpublish posts.
- Manage slugs.
- Add cover image URLs.
- Add tags or categories.
- Edit excerpts.
- Edit article content.

Blog posts should support:

- Title.
- Slug.
- Tag/category.
- Excerpt.
- Cover image URL.
- Body content.
- Publication status.
- Creation timestamp.
- Updated timestamp.

Only published posts should be publicly visible.

Use safe content-rendering practices. Do not blindly render arbitrary untrusted HTML.

## 11.2 Gallery

The public gallery should:

- Display images.
- Support categories.
- Support captions.
- Preserve image aspect ratios.
- Support a lightbox or expanded view.
- Support responsive layouts.

Administrators should be able to:

- Add images.
- Edit captions.
- Set categories.
- Change display order.
- Remove images.

For the initial version, use image URLs rather than introducing S3, Cloudinary or another file-storage service.

There is no requirement to build an upload-storage system.

## 11.3 Reviews

Visitors or attendees should be able to submit reviews.

A review should contain:

- Name or reviewer identity.
- Event association.
- Rating.
- Review text.
- Creation timestamp.
- Moderation status.

Use a rating scale of 1–5.

Administrators should be able to:

- View reviews.
- Approve reviews.
- Hide reviews.
- Remove inappropriate reviews.
- View associated events.

Only approved reviews should be displayed publicly.

Where practical, restrict verified-attendance reviews to people who actually booked the event.

Prevent obvious duplicate or abusive submissions.

## 11.4 Enquiries and contact messages

Provide a general contact form.

Suggested fields:

- Name.
- Email.
- Phone, optional.
- Subject.
- Message.

Administrators should be able to view and manage enquiries.

Use the following operational status workflow:

- New.
- Contacted.
- Resolved.

Do not confuse enquiry status with payment or booking status.

New enquiries should trigger appropriate administrator notifications and may receive an acknowledgement email.

The primary database write must remain authoritative.

---

# 12. ADMIN DASHBOARD

The admin dashboard is a major part of Gatherly.

It should use a protected layout with a shared navigation shell.

## 12.1 Dashboard overview

Display useful platform metrics:

- Total events.
- Published events.
- Upcoming events.
- Total bookings.
- Confirmed bookings.
- Pending bookings.
- Cancelled bookings.
- Total attendees.
- Successful payments.
- Pending payments.
- Revenue.
- Recent bookings.
- Recent enquiries.
- Upcoming events.

Financial metrics must use verified payment records rather than simply summing unverified order amounts.

## 12.2 Admin pages

Required admin areas:

- Dashboard.
- Events.
- Event creation.
- Event editing.
- Event details.
- Categories.
- Organisers.
- Ticket types.
- Bookings.
- Booking details.
- Attendees.
- Payments.
- Cancellation requests.
- Enquiries.
- Reviews.
- Blog.
- Gallery.
- Admin account/password management.

## 12.3 Tables and operational usability

Admin lists should support:

- Pagination.
- Search.
- Filtering.
- Sorting where useful.
- Loading states.
- Empty states.
- Error states.
- Confirmation dialogs for destructive actions.

Do not load unlimited records into the browser.

Use backend pagination for growing datasets.

## 12.4 Exports

Administrators should be able to export useful operational data.

At minimum, plan CSV exports for:

- Event bookings.
- Attendees.
- Payment records.
- Enquiries.

Exported data must respect access permissions and avoid unnecessary sensitive information.

---

# 13. DATA MODEL AND DATABASE REQUIREMENTS

Use PostgreSQL through Neon and Prisma.

The agent should propose a complete Prisma data model before implementation.

The following are the expected conceptual entities. The final schema may adjust names and relations when justified.

## 13.1 Core entities

### AdminUser

Represents administrative users.

Expected information:

- ID.
- Name.
- Email.
- Password hash.
- Created timestamp.
- Updated timestamp.

Email must be unique.

### User

Represents attendee/customer accounts.

Expected information:

- ID.
- Name.
- Email.
- Password hash.
- Phone.
- Email verification status.
- Created timestamp.
- Updated timestamp.

Email must be unique.

### EmailVerificationToken

Supports attendee email verification.

Store a secure token representation, expiry and usage information.

### PasswordResetToken

Supports password recovery.

Tokens must be single-use and expire.

### Organiser

Represents an event organiser.

Expected information:

- ID.
- Name.
- Slug.
- Description.
- Logo URL.
- Contact email.
- Website.
- Social links where appropriate.
- Location.
- Created timestamp.
- Updated timestamp.

### EventCategory

Represents an event category.

Expected information:

- ID.
- Name.
- Slug.
- Description.
- Active status.
- Created timestamp.
- Updated timestamp.

### Event

Represents an event.

Expected information:

- ID.
- Title.
- Slug.
- Description.
- Short description.
- Category association.
- Organiser association.
- Event format.
- Venue information.
- Online event information.
- Start date/time.
- End date/time.
- Time zone.
- Registration opening and closing times.
- Capacity.
- Publication status.
- Featured status.
- Cancellation policy.
- SEO metadata.
- Created timestamp.
- Updated timestamp.

### EventImage

Optional separate entity for additional event images.

### EventAgendaItem

Represents an event schedule item.

Expected information:

- Event association.
- Title.
- Description.
- Start time.
- End time.
- Display order.

### TicketType

Represents a ticket option for an event.

Expected information:

- Event association.
- Name.
- Description.
- Price.
- Currency.
- Quantity available.
- Inventory information.
- Sale start.
- Sale end.
- Maximum per booking.
- Active status.
- Created timestamp.
- Updated timestamp.

### Booking

Represents the order created by a customer.

Expected information:

- ID.
- Public booking reference.
- Optional user association.
- Event association.
- Customer name.
- Customer email.
- Customer phone.
- Subtotal.
- Discount, if supported.
- Fees, if supported.
- Total amount.
- Currency.
- Booking status.
- Payment status.
- Reservation expiry.
- Created timestamp.
- Updated timestamp.

The booking must preserve a historical snapshot of important commercial information.

Changing an event or ticket price must not rewrite an existing booking.

### BookingItem

Represents a ticket type and quantity purchased in a booking.

Expected information:

- Booking association.
- Ticket type association.
- Ticket name snapshot.
- Unit price snapshot.
- Quantity.
- Line total.

### Attendee

Represents an individual attendee associated with a booking.

Expected information:

- Booking association.
- Optional user association.
- Name.
- Email where required.
- Other event-specific attendee information where justified.

One booking can contain multiple attendees.

### Ticket

Represents an issued ticket.

Expected information:

- Booking association.
- Booking item association.
- Event association.
- Ticket type association.
- Attendee association where applicable.
- Unique ticket code.
- Ticket status.
- Issued timestamp.

### Payment

Represents a payment attempt or transaction.

Expected information:

- Booking association.
- Provider.
- Reference.
- Provider transaction ID.
- Amount.
- Currency.
- Payment status.
- Payment method.
- Created timestamp.
- Updated timestamp.

### PaymentEvent

Represents a provider callback, webhook or verification event.

Expected information:

- Optional payment association.
- Optional booking association.
- Provider.
- Reference.
- Event type.
- Reported status.
- Payload or safely retained raw data.
- Received timestamp.

Payment audit information must be preserved appropriately.

### Refund

Represents refund information.

Expected information:

- Payment association.
- Amount.
- Currency.
- Reason.
- Status.
- Provider reference if available.
- Processing method.
- Created timestamp.
- Updated timestamp.

The initial version may support manual refund tracking without automatic Paystack refund processing.

### CancellationRequest

Represents a customer request to cancel a booking or request assistance.

### ContactMessage

Represents general enquiries.

### Review

Represents customer reviews.

### BlogPost

Represents published or draft articles.

### GalleryPhoto

Represents gallery images.

### AuditLog

Records important administrative operations where needed.

Examples:

- Event publication.
- Ticket price changes.
- Booking status changes.
- Manual payment adjustments.
- Refund status changes.
- Administrative deletion or archival.

## 13.2 Relationship requirements

At minimum, model these relationships correctly:

- One organiser has many events.
- One category has many events.
- One event has many ticket types.
- One event has many bookings.
- One booking has many booking items.
- One booking has many attendees.
- One booking may have multiple payment attempts, subject to the payment design.
- One payment has payment events.
- One booking may have multiple issued tickets.
- One attendee account may have many bookings.
- One booking may be associated with a registered user or be a guest booking.
- One event has many reviews.
- One event has many agenda items.
- One event may have many images.

The agent must explicitly consider delete behaviour.

For example:

- Deleting a ticket type must not destroy historical booking item snapshots.
- Deleting an event must not destroy financial history.
- Deleting a booking must not casually cascade-delete payment audit records.
- User deletion must not erase legally or operationally important booking records.

Prefer archival, restrictive deletion or carefully chosen `SetNull` relationships where appropriate.

## 13.3 Data modelling rules

- Use appropriate unique constraints.
- Use indexes for common search and filter operations.
- Use database constraints where they protect important business rules.
- Use transactions for multi-record operations that must be atomic.
- Do not over-normalise historical commercial snapshots.
- Do not store money as floating-point values.
- Do not mix booking state with payment state.
- Do not use arbitrary free-form strings for important states without a documented reason.
- Use enums or validated state representations where appropriate.
- Use CUID identifiers consistently unless a justified alternative is selected.
- Include creation and update timestamps where useful.

---

# 14. REST API REQUIREMENTS

The backend must expose a REST API through Express.

Use `/api` as the API prefix.

The following is a functional API inventory, not a mandate to implement every endpoint in one large slice.

The agent should refine it into a coherent endpoint design.

## 14.1 Public event endpoints

Suggested endpoints:

- `GET /api/events`
- `GET /api/events/:slug`
- `GET /api/events/featured`
- `GET /api/events/upcoming`
- `GET /api/categories`
- `GET /api/organisers/:slug`

Support appropriate query parameters for search, filtering, pagination and sorting.

## 14.2 Public booking endpoints

- `POST /api/bookings`
- `GET /api/bookings/:reference`
- `POST /api/bookings/:reference/claim` or equivalent secure guest retrieval flow.
- `POST /api/bookings/:reference/cancel-request`

Do not expose private booking data through unrestricted public GET requests.

## 14.3 Payment endpoints

- `POST /api/payments/initialize`
- `GET /api/payments/verify/:reference`
- `POST /api/payments/webhook`

## 14.4 Attendee authentication endpoints

- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`
- `POST /api/auth/verify-email`
- `POST /api/auth/resend-verification`
- `POST /api/auth/forgot-password`
- `POST /api/auth/reset-password`

The exact token delivery mechanism should be documented.

## 14.5 Attendee account endpoints

- `GET /api/account/profile`
- `PATCH /api/account/profile`
- `GET /api/account/bookings`
- `GET /api/account/bookings/:reference`
- `GET /api/account/tickets`

All account endpoints must enforce ownership.

## 14.6 Public content endpoints

- `GET /api/blog`
- `GET /api/blog/:slug`
- `GET /api/gallery`
- `GET /api/reviews`
- `POST /api/reviews`
- `POST /api/contact-messages`

## 14.7 Admin authentication endpoints

- `POST /api/admin/login`
- `POST /api/admin/logout`
- `GET /api/admin/me`
- `POST /api/admin/change-password`

## 14.8 Admin overview endpoints

- `GET /api/admin/overview`

The overview should provide the information needed by the dashboard.

## 14.9 Admin event management endpoints

- `GET /api/admin/events`
- `GET /api/admin/events/:id`
- `POST /api/admin/events`
- `PATCH /api/admin/events/:id`
- `DELETE /api/admin/events/:id` where safe.
- `POST /api/admin/events/:id/publish`
- `POST /api/admin/events/:id/archive`

## 14.10 Admin category endpoints

- `GET /api/admin/categories`
- `POST /api/admin/categories`
- `PATCH /api/admin/categories/:id`
- `DELETE /api/admin/categories/:id` where safe.

## 14.11 Admin organiser endpoints

- `GET /api/admin/organisers`
- `POST /api/admin/organisers`
- `PATCH /api/admin/organisers/:id`
- `DELETE /api/admin/organisers/:id` where safe.

## 14.12 Admin ticket endpoints

- `GET /api/admin/events/:eventId/ticket-types`
- `POST /api/admin/events/:eventId/ticket-types`
- `PATCH /api/admin/ticket-types/:id`
- `DELETE /api/admin/ticket-types/:id` where safe.

## 14.13 Admin booking endpoints

- `GET /api/admin/bookings`
- `GET /api/admin/bookings/:id`
- `PATCH /api/admin/bookings/:id`
- `GET /api/admin/bookings/export`

Administrative status changes must follow valid state transitions.

## 14.14 Admin payment endpoints

- `GET /api/admin/payments`
- `GET /api/admin/payments/:id`
- `GET /api/admin/payments/export`

## 14.15 Admin cancellation and refund endpoints

- `GET /api/admin/cancellation-requests`
- `PATCH /api/admin/cancellation-requests/:id`
- `GET /api/admin/refunds`
- `POST /api/admin/refunds` or an equivalent controlled manual refund-recording endpoint.
- `PATCH /api/admin/refunds/:id`

These endpoints must not falsely claim that an external refund has been processed.

## 14.16 Admin content endpoints

Reviews:

- `GET /api/admin/reviews`
- `PATCH /api/admin/reviews/:id`
- `DELETE /api/admin/reviews/:id`

Blog:

- `GET /api/admin/blog`
- `POST /api/admin/blog`
- `PATCH /api/admin/blog/:id`
- `DELETE /api/admin/blog/:id`

Gallery:

- `GET /api/admin/gallery`
- `POST /api/admin/gallery`
- `PATCH /api/admin/gallery/:id`
- `DELETE /api/admin/gallery/:id`

Enquiries:

- `GET /api/admin/contact-messages`
- `PATCH /api/admin/contact-messages/:id`

## 14.17 Health endpoint

Provide:

- `GET /health`

It should expose a simple application health response.

Do not expose secrets or sensitive internal information.

---

# 15. FRONTEND ARCHITECTURE

Use Next.js App Router.

The frontend and backend must remain separate applications.

## 15.1 Server Components

Use React Server Components by default.

They should be used for pages that primarily retrieve and render data.

Examples:

- Homepage content.
- Public event listing.
- Event detail pages.
- Organiser pages.
- Blog listing.
- Blog detail pages.
- Public reviews.

## 15.2 Client Components

Use Client Components only when browser-side interaction is required.

Examples:

- Search controls.
- Filters.
- Booking forms.
- Ticket quantity selectors.
- Interactive checkout states.
- Login forms.
- Registration forms.
- Admin tables with interactive controls.
- Modals.
- Lightboxes.
- Dashboard charts where interaction is needed.

Do not convert entire pages into Client Components merely because one small section needs interaction.

## 15.3 Route groups

Use route groups to organise public and protected application sections.

A possible structure:

```text
apps/web/
└── app/
    ├── (public)/
    │   ├── page.tsx
    │   ├── events/
    │   │   ├── page.tsx
    │   │   └── [slug]/
    │   │       └── page.tsx
    │   ├── organisers/
    │   ├── categories/
    │   ├── about/
    │   ├── contact/
    │   ├── blog/
    │   ├── gallery/
    │   └── reviews/
    ├── (auth)/
    │   ├── login/
    │   ├── register/
    │   ├── forgot-password/
    │   └── reset-password/
    ├── booking/
    │   ├── checkout/
    │   ├── confirmation/
    │   └── callback/
    ├── account/
    │   ├── layout.tsx
    │   ├── page.tsx
    │   ├── bookings/
    │   └── profile/
    └── admin/
        ├── login/
        └── (protected)/
            ├── layout.tsx
            ├── page.tsx
            ├── events/
            ├── categories/
            ├── organisers/
            ├── ticket-types/
            ├── bookings/
            ├── attendees/
            ├── payments/
            ├── refunds/
            ├── cancellation-requests/
            ├── enquiries/
            ├── reviews/
            ├── blog/
            └── gallery/
```

This is a proposed structure, not an instruction to create every folder immediately.

## 15.4 API client

Create a shared API client.

It should:

- Use `NEXT_PUBLIC_API_URL`.
- Handle JSON responses.
- Include credentials when required.
- Handle common HTTP errors.
- Avoid duplicating fetch configuration across components.
- Support typed request and response contracts.
- Provide a consistent approach to API failures.

Admin and attendee requests must send credentials when required by cookie authentication.

## 15.5 Forms

Forms should:

- Have explicit validation.
- Display field-level errors.
- Display server errors.
- Show loading states.
- Prevent accidental duplicate submission.
- Provide success feedback.
- Preserve useful input when retrying where safe.

Do not assume TypeScript types validate incoming API responses at runtime.

Use Zod on the backend and appropriate frontend validation.

---

# 16. BACKEND ARCHITECTURE

Use Express 4 and TypeScript.

The backend should be structured into routes, middleware, services and shared libraries.

Suggested structure:

```text
apps/server/
├── src/
│   ├── index.ts
│   ├── app.ts
│   ├── routes/
│   │   ├── events.ts
│   │   ├── bookings.ts
│   │   ├── payments.ts
│   │   ├── auth.ts
│   │   ├── account.ts
│   │   ├── categories.ts
│   │   ├── organisers.ts
│   │   ├── blog.ts
│   │   ├── gallery.ts
│   │   ├── reviews.ts
│   │   ├── contactMessages.ts
│   │   └── admin/
│   ├── middleware/
│   │   ├── asyncHandler.ts
│   │   ├── errorHandler.ts
│   │   ├── requireAdmin.ts
│   │   └── requireUser.ts
│   ├── services/
│   │   ├── email.ts
│   │   ├── paystack.ts
│   │   ├── sheets.ts
│   │   ├── booking.ts
│   │   ├── ticketInventory.ts
│   │   └── payment.ts
│   ├── lib/
│   │   ├── env.ts
│   │   ├── errors.ts
│   │   ├── jwt.ts
│   │   ├── prisma.ts
│   │   └── slug.ts
│   └── types/
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts
├── .env.example
└── package.json
```

The agent may propose a different organisation if it improves clarity, but should not introduce unnecessary abstraction.

## 16.1 Route responsibilities

Routes should handle HTTP concerns:

- Request parsing.
- Validation.
- Authentication middleware.
- Calling services.
- Returning appropriate responses.

## 16.2 Service responsibilities

Services should contain reusable business logic.

Examples:

- Booking creation.
- Inventory reservation.
- Payment initialization.
- Payment verification.
- Payment confirmation.
- Ticket issuance.
- Email delivery.
- Google Sheets mirroring.

Do not put complex business logic directly inside route handlers.

## 16.3 Middleware

Use shared middleware for:

- Authentication.
- Authorisation.
- Async error propagation.
- Error handling.
- Other cross-cutting request concerns.

## 16.4 Validation

Use Zod for runtime validation of incoming API requests.

Every public write endpoint must validate its input.

Validate important environment variables at application startup.

Do not trust values merely because they have TypeScript types.

---

# 17. REQUIRED TECHNOLOGY STACK

The purpose of this project is to practise the technology stack used by Thynkcity.

Do not replace it with another stack.

Versions below reflect the Thynkcity engineering documentation where specified. Before implementation, verify compatibility between installed package versions and the project environment. Do not upgrade frameworks casually.

## 17.1 Frontend

| Technology | Required use |
|---|---|
| Next.js 16.x | Frontend framework |
| React 19.x | UI library |
| React DOM 19.x | Rendering |
| TypeScript 5.x | Type safety |
| Tailwind CSS 4.x | Styling |
| `@tailwindcss/postcss` 4.x | Tailwind/PostCSS integration |
| ESLint 9.x | Linting |
| `eslint-config-next` 16.x | Next.js lint configuration |
| Turbopack | Development/build bundling |
| Next.js App Router | Filesystem routing |

## 17.2 Backend

| Technology | Required use |
|---|---|
| Node.js 20+ | Runtime |
| Express 4.21 | HTTP server and routing |
| TypeScript 5.x | Backend typing |
| Prisma 6.x | ORM and migrations |
| `@prisma/client` 6.x | Database client |
| PostgreSQL | Relational database |
| Zod 3.x | Runtime validation |
| bcryptjs 2.x | Password hashing |
| jsonwebtoken 9.x | JWT creation and verification |
| cookie-parser 1.4 | Cookie parsing |
| cors 2.8 | Cross-origin configuration |
| dotenv 16.x | Environment configuration |
| tsx 4.x | TypeScript development runtime |
| native `fetch` | External API communication |

## 17.3 External integrations

| Technology | Required use |
|---|---|
| Paystack | Hosted checkout and payment verification |
| Resend 4.x | Transactional email |
| googleapis 173.x | Google Sheets integration |
| Google service account | Sheets authentication |

Paystack must be integrated through native `fetch`, following the same approach as the Thynkcity codebase.

Do not add a Paystack SDK unless there is a compelling reason and the owner explicitly approves it.

## 17.4 Infrastructure

| Technology | Required use |
|---|---|
| npm workspaces | Monorepo management |
| concurrently | Run frontend and backend together |
| Neon | Hosted PostgreSQL |
| Railway | Separate frontend/backend deployment |
| Cloudflare | DNS and domain configuration |
| Git | Version control |

## 17.5 Explicitly excluded technologies

Do not introduce these as part of the initial architecture:

- NestJS.
- Fastify.
- MongoDB.
- Firebase.
- Supabase.
- GraphQL.
- Redis.
- BullMQ.
- Kubernetes.
- Microservices.
- A separate Python backend.
- A separate Java backend.
- A new authentication provider.
- A different ORM.
- A different payment provider.

The project should remain a two-application monorepo with one PostgreSQL database.

---

# 18. SYSTEM ARCHITECTURE AND DEPLOYMENT

## 18.1 Monorepo

Use npm workspaces.

Suggested repository:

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

`apps/web` contains the Next.js application.

`apps/server` contains the Express API.

Both applications use TypeScript.

The database schema and Prisma migrations live in the backend application.

## 18.2 Separate deployments

Deploy the frontend and backend as separate Railway services.

Use one Neon PostgreSQL database.

Conceptually:

```text
Browser
   |
   v
Next.js frontend
Railway
   |
   | HTTP / REST / Cookies
   v
Express backend
Railway
   |
   v
Prisma
   |
   v
Neon PostgreSQL

Express backend
   |
   +---- Paystack
   |
   +---- Resend
   |
   +---- Google Sheets
```

## 18.3 Why the backend must remain separate

Do not move the backend into Next.js API routes.

The separate Express backend exists for important reasons:

1. Secrets remain server-side.
2. Payment amounts and references are controlled by the backend.
3. Payment webhooks can be handled with the original raw request body.
4. Business logic remains separate from frontend rendering.
5. The architecture mirrors the codebase the owner wants to become comfortable working in.

Next.js Server Components are not a replacement for Express business logic.

## 18.4 Environment variables

The backend should have an `.env.example` containing the documented configuration shape.

Expected variables include:

```text
DATABASE_URL=
JWT_SECRET=
WEB_ORIGIN=
NODE_ENV=

PAYSTACK_SECRET_KEY=
PAYSTACK_PUBLIC_KEY=

RESEND_API_KEY=
EMAIL_FROM=
EMAIL_TO_GENERAL=

GOOGLE_SERVICE_ACCOUNT_EMAIL=
GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY=
GOOGLE_SHEETS_SPREADSHEET_ID=

ADMIN_SEED_EMAIL=
ADMIN_SEED_PASSWORD=
ADMIN_SEED_NAME=
```

The frontend should have:

```text
NEXT_PUBLIC_API_URL=
```

Additional variables may be introduced only when justified.

Secrets must never be committed to Git or exposed through frontend environment variables.

Validate required variables using Zod.

Do not silently fall back to insecure defaults for secrets.

## 18.5 Local development

The project should support:

- One root installation.
- Running frontend and backend together.
- Running either application independently.
- Local database migration.
- Database seeding.
- Separate frontend and backend environment files.

Suggested development ports:

- Frontend: `http://localhost:3000`
- Backend: `http://localhost:4000`
- Health check: `http://localhost:4000/health`

The root should expose useful scripts for development, individual application execution, building and checks.

---

# 19. IMPORTANT BUSINESS RULES AND INVARIANTS

These rules are not optional implementation details. They protect the correctness of the product.

## 19.1 Booking integrity

- A booking must reference a real event.
- An event must be published and bookable before a public booking can be created.
- A ticket type must belong to the selected event.
- Ticket quantities must be valid.
- Ticket availability must be checked atomically.
- A booking must preserve the price agreed at creation time.
- A booking reference must be unique.
- Duplicate requests must not create unintended duplicate bookings.
- A booking must not become confirmed merely because the frontend says so.

## 19.2 Inventory integrity

- Ticket sales must not exceed available capacity.
- Pending reservations must have a defined expiry policy.
- Expired reservations must release inventory.
- Failed payments must not produce confirmed tickets.
- Successful payments must confirm the relevant reservation.
- Duplicate payment notifications must not issue duplicate tickets.
- Concurrent bookings must not oversell inventory.

## 19.3 Payment integrity

- Only the backend can determine the authoritative amount.
- Paystack references must be associated with the correct booking.
- Payment verification must happen server-side.
- Webhook signatures must be verified against the raw request body.
- A payment must not be processed twice.
- Payment events must be auditable.
- A payment marked paid must not accidentally revert to pending because of a delayed duplicate event.
- Failed or abandoned payments must not issue tickets.
- A refund must not be recorded as completed without a valid operational basis.

## 19.4 Authentication integrity

- Passwords must be hashed.
- JWT secrets must be private.
- Authentication cookies must be HTTP-only.
- Admin endpoints must require admin authentication.
- Attendee endpoints must enforce user ownership.
- Public endpoints must not expose private account or booking information.
- The frontend must never be the only security boundary.

## 19.5 Integration integrity

- PostgreSQL is the authoritative data source.
- Email failure must not invalidate a successful booking.
- Google Sheets failure must not invalidate a successful booking.
- Paystack failure must not cause an order to be incorrectly marked paid.
- External integrations must have clear error handling.

## 19.6 Historical data integrity

- Event price changes must not alter old booking prices.
- Ticket name changes must not alter historical booking item snapshots.
- Payment history must remain available for audit purposes.
- Important business records must not be deleted through careless cascading relations.

---

# 20. SECURITY AND ERROR HANDLING

Security must be part of the implementation plan from the beginning.

Required considerations:

- Input validation.
- Password hashing.
- Secure JWT handling.
- HTTP-only cookies.
- Correct CORS configuration.
- Authentication middleware.
- Authorisation checks.
- User ownership checks.
- Webhook signature verification.
- Environment variable validation.
- No secrets in frontend bundles.
- No sensitive information in logs.
- Safe HTML rendering.
- SQL injection protection through Prisma's safe query patterns.
- Appropriate error responses.
- Protection against duplicate submissions.
- Safe handling of booking references.
- Secure guest booking retrieval.
- Appropriate rate limiting or abuse protection for sensitive public endpoints.

The Thynkcity codebase documents a single-origin CORS setup and notes that public endpoint rate limiting is not currently implemented. Gatherly should not automatically inherit that limitation if a sensible lightweight protection is appropriate.

Do not introduce a complex security platform.

Use the specified stack and explain any additional dependency before introducing it.

## 20.1 Error handling

Create a consistent backend error-handling strategy.

Distinguish:

- Validation errors.
- Authentication errors.
- Authorisation errors.
- Not-found errors.
- Business-rule conflicts.
- Payment errors.
- External service failures.
- Unexpected server errors.

Do not return every error as HTTP 500.

Do not leak stack traces or sensitive internal information to public clients.

The frontend should provide useful error, loading and empty states.

---

# 21. TESTING REQUIREMENTS

Testing must be included in the roadmap, not postponed until the end.

The agent should propose a practical testing strategy compatible with the specified stack.

At minimum, plan for:

## 21.1 Backend tests

- Request validation.
- Event creation and retrieval.
- Ticket type validation.
- Booking creation.
- Inventory reservation.
- Inventory release.
- Booking state transitions.
- Payment initialization.
- Payment verification.
- Webhook signature validation.
- Duplicate webhook handling.
- Idempotent ticket issuance.
- Attendee authentication.
- Admin authentication.
- Ownership checks.
- Enquiry creation.
- Content publication rules.

## 21.2 Frontend tests

- Event listing rendering.
- Event detail rendering.
- Search and filtering.
- Booking form validation.
- Ticket quantity selection.
- Checkout state.
- Payment callback states.
- Login forms.
- Protected page behaviour.
- Admin CRUD interactions.
- Empty and error states.

## 21.3 Integration tests

Test complete workflows across frontend, backend and database.

Important scenarios:

1. Administrator creates an event and it appears publicly.
2. Administrator creates ticket types and the public event page displays them.
3. Customer books a free event and receives a confirmed booking.
4. Customer creates a paid booking and is redirected to Paystack.
5. Successful payment confirms the booking.
6. A webhook confirms a booking even if the customer never returns to the callback page.
7. A callback confirms a booking even if the webhook arrives later.
8. Duplicate webhook deliveries do not create duplicate tickets.
9. Failed payment does not confirm the booking.
10. Inventory cannot be oversold through concurrent bookings.
11. Guest booking retrieval is protected.
12. An attendee cannot access another attendee's booking.
13. An unauthenticated visitor cannot access admin endpoints.
14. A failed email delivery does not invalidate a successful booking.
15. A failed Google Sheets write does not invalidate a successful booking.

Use Paystack test mode.

Never use real payments for automated development tests.

Do not send unintended real customer emails.

---

# 22. KNOWN SCOPE BOUNDARIES AND FUTURE ENHANCEMENTS

The following are not required for the initial version unless the agent identifies a genuine dependency.

They should be recorded separately from the required product scope.

- Multiple organiser login accounts.
- Advanced role-based access control.
- Organiser self-service dashboard.
- QR code ticket scanning.
- Venue check-in application.
- Automatic refunds through Paystack.
- Partial refunds.
- Discount codes and promotional campaigns.
- Group booking discounts.
- Installment payments.
- Recurring events.
- Waitlists for sold-out events.
- Event reminders and scheduled notifications.
- Calendar integrations.
- SMS notifications.
- Multiple payment providers.
- Multi-currency payment processing.
- Advanced revenue analytics.
- Advanced SEO tooling.
- Dedicated image hosting.
- S3 or Cloudinary uploads.
- Redis.
- Background job queues.
- Microservices.

Do not silently add these to the initial implementation plan as mandatory work.

If any become necessary to satisfy a required feature, explain why and seek approval.

---

# 23. DEVELOPMENT CONVENTIONS AND AGENT BEHAVIOUR

The project owner is learning the stack.

The agent must optimise for understandable, maintainable code rather than producing the largest amount of code in the shortest time.

## 23.1 TypeScript

- Use TypeScript throughout frontend and backend.
- Avoid `any`.
- Avoid unsafe type assertions.
- Prefer explicit interfaces and types.
- Validate external data at runtime.
- Keep API contracts understandable.
- Do not pretend TypeScript provides runtime validation.

## 23.2 React and Next.js

- Prefer Server Components.
- Use Client Components only where interaction requires them.
- Keep components focused.
- Avoid unnecessary global state.
- Avoid putting all logic in one component.
- Follow the installed Next.js version's documentation.
- Do not use outdated Next.js patterns without verifying compatibility.
- Await dynamic route parameters and search parameters where required by the installed Next.js version.

## 23.3 Express

- Keep route handlers small.
- Use services for reusable business logic.
- Use shared async error handling.
- Validate requests using Zod.
- Use shared Prisma client configuration.
- Keep authentication and authorisation checks on the backend.
- Avoid duplicating the same business rules across routes.

## 23.4 Prisma and PostgreSQL

- Use Prisma migrations.
- Do not casually use `db push` as a substitute for migration history.
- Do not edit applied migrations.
- Do not reset a production database.
- Do not delete data to make a feature work.
- Use transactions where operations must be atomic.
- Do not hold database transactions open while waiting for external network calls.

## 23.5 Code ownership and learning

Whenever the agent introduces a concept the owner may not know, explain it in practical terms.

Where useful, relate unfamiliar concepts to Java/Spring equivalents.

Examples:

| TypeScript stack concept | Familiar Java/backend comparison |
|---|---|
| Express route handler | Controller endpoint |
| Express middleware | Filter/interceptor-style request processing |
| Prisma | ORM similar in purpose to JPA/Hibernate |
| Zod | Runtime request validation |
| TypeScript interface | Compile-time contract/type |
| Promise | Asynchronous result |
| React component | UI component |
| Next.js Server Component | Server-rendered UI component |
| HTTP-only cookie | Server-controlled browser session credential |

These comparisons are teaching aids, not claims that the technologies behave identically.

## 23.6 Avoid unnecessary complexity

Do not introduce:

- Premature abstractions.
- Generic repository layers for every model without need.
- Excessive design patterns.
- Unnecessary state-management libraries.
- Multiple competing validation systems.
- Duplicate API clients.
- Unnecessary dependencies.
- Overly generic service classes.
- A complicated event-driven architecture for a small monolith.

The goal is a clean, understandable modular monolith.

---

# 24. DOCUMENTATION REQUIREMENTS

The project should have documentation that helps a new developer understand it.

Plan for:

- Root README.
- Local setup guide.
- Architecture overview.
- Database relationship documentation.
- API documentation.
- Authentication flow documentation.
- Booking lifecycle documentation.
- Payment lifecycle documentation.
- Webhook handling documentation.
- Environment variable reference.
- Deployment guide.
- Testing guide.
- Known limitations.

Important business flows should be documented with sequence diagrams or similarly clear descriptions.

The documentation should explain what happens when a user performs important actions, not just list the files.

---

# 25. EXPECTED FINAL PRODUCT

When the project is complete, Gatherly should allow the following end-to-end experience.

## Public customer experience

1. A visitor opens Gatherly.
2. The visitor browses or searches for events.
3. The visitor opens an event.
4. The visitor views event information and available ticket types.
5. The visitor selects tickets.
6. The visitor enters booking information.
7. The visitor can continue as a guest or use an attendee account.
8. The backend validates the booking.
9. The system reserves inventory safely.
10. The booking is created.
11. If the booking is free, it can be confirmed without payment.
12. If the booking is paid, the backend initializes Paystack.
13. The visitor completes hosted checkout.
14. Paystack sends a webhook.
15. The backend verifies the payment.
16. The booking is confirmed.
17. Tickets are issued.
18. Confirmation emails are sent.
19. The booking is mirrored to Google Sheets.
20. The customer can view their booking and tickets.

## Administrative experience

1. An administrator logs in.
2. The administrator opens the dashboard.
3. The administrator creates an organiser.
4. The administrator creates an event.
5. The administrator configures event details.
6. The administrator creates ticket types.
7. The administrator publishes the event.
8. The event becomes publicly discoverable.
9. Customers begin booking.
10. The administrator views bookings.
11. The administrator checks payment statuses.
12. The administrator views attendees.
13. The administrator handles cancellation requests.
14. The administrator records manual refunds where necessary.
15. The administrator manages reviews, enquiries, blog content and gallery content.
16. The administrator can export operational information.

## Engineering experience

The owner should be able to:

- Navigate the monorepo.
- Understand the frontend/backend boundary.
- Create Next.js routes.
- Work with Server Components and Client Components.
- Build React forms.
- Use TypeScript comfortably.
- Create Express endpoints.
- Validate requests with Zod.
- Model relationships with Prisma.
- Write and apply migrations.
- Implement cookie-based authentication.
- Handle CORS.
- Integrate external APIs.
- Implement payment webhooks.
- Reason about idempotency.
- Handle database transactions.
- Deploy separate frontend and backend services.
- Debug full-stack workflows.

---

# 26. AGENT'S REQUIRED ROADMAP FORMAT

After analysing this specification, produce `docs/IMPLEMENTATION_ROADMAP.md`.

Use the following structure.

## A. Project understanding

Summarise:

- What Gatherly is.
- Who uses it.
- Its major workflows.
- Why it is being built.
- The learning objectives.
- The architecture.

Do not merely repeat the specification. Demonstrate that you understand how the parts fit together.

## B. Architecture proposal

Describe:

- Monorepo structure.
- Frontend responsibilities.
- Backend responsibilities.
- Database responsibilities.
- External integrations.
- Authentication boundaries.
- Payment boundaries.
- Important data relationships.

Identify any architectural decisions that still need owner approval.

## C. Dependency map

Identify which features depend on other features.

For example:

- Ticket booking depends on event and ticket data.
- Payment depends on booking creation.
- Ticket issuance depends on booking confirmation.
- Attendee booking history depends on booking ownership.
- Admin booking management depends on booking persistence.
- Google Sheets mirroring depends on reliable primary database operations.

Do not force unrelated features into one dependency chain.

## D. Vertical slice breakdown

Every slice should use a consistent format:

### Slice ID and title

**Goal:** What observable functionality does this slice deliver?

**Why it exists:** What user or engineering need does it satisfy?

**Prerequisites:** What must already exist?

**Frontend work:**
- Specific UI and integration work.

**Backend work:**
- Specific routes, middleware or services.

**Database work:**
- Models, fields, relations, constraints or migrations.

**Integrations:**
- External services involved, if any.

**Acceptance criteria:**
- Observable conditions that must be true before the slice is complete.

**Tests:**
- Relevant unit, integration or end-to-end tests.

**Learning concepts:**
- The important technologies or concepts the owner will practise.

**Risks and notes:**
- Any important business or technical considerations.

Slices should be ordered by dependency, not by which part of the application looks easiest to build.

## E. Milestones

Group related slices into sensible milestones.

A milestone should represent a meaningful increase in product capability.

## F. Coverage audit

At the end of the roadmap, include a feature coverage checklist mapping every major section of this specification to one or more slice IDs.

This is essential.

The agent must demonstrate that no required feature has been silently omitted.

## G. Open decisions

List questions that require the owner's input.

Do not block the entire plan because of minor unknowns.

Recommend sensible defaults where possible.

## H. Definition of project completion

Define how to verify that Gatherly is a working product and that the owner has achieved the learning objectives.

---

# 27. FINAL INSTRUCTIONS

Treat this specification as the complete intended product scope.

The agent's first responsibility is to understand the entire system and produce a complete, dependency-aware, thin vertical slice roadmap.

Do not begin implementation until the roadmap has been presented and the owner has approved the direction.

Preserve all required features.

If you identify a conflict, missing decision or technical risk, document it instead of quietly changing the specification.

The project must remain:

- A two-application TypeScript monorepo.
- Next.js frontend.
- Express backend.
- Prisma and PostgreSQL database.
- Paystack payment integration.
- Resend email integration.
- Google Sheets integration.
- Railway deployment.
- Neon database hosting.
- Cloudflare DNS.

Most importantly, build Gatherly in a way that helps its owner become genuinely comfortable reading, understanding, maintaining and contributing to a codebase like Thynkcity.

**The goal is not just to finish the application. The goal is to understand the engineering behind it.**