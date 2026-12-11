# Database model

The Prisma schema is the source of truth for the PostgreSQL data model. Apply committed migrations with `npm run db:migrate`; use `npm run db:generate` after schema changes. The first migration is generated from an empty PostgreSQL database and should be followed by additive migrations as the slices evolve.

## Conventions

- Every model uses a CUID primary key. Creation timestamps default to `now()` and mutable records use Prisma's `@updatedAt`.
- Prices and totals are integer minor units, never floating-point values. Currency is stored as a three-character ISO code; the initial default is `NGN`.
- Public URL names are normalized to URL-safe slugs with the shared `slugify` helper. The admin forms accept human-readable text (including spaces and punctuation) and transform it before submission; PostgreSQL enforces uniqueness, so callers must handle collisions.
- `Organiser` and `EventCategory` both use `isActive` for reversible public visibility. Deactivation hides a record from public event discovery and organiser pages without changing its event relations.
- State-machine values are Prisma enums. Booking and payment state remain separate.
- Every Prisma relation has an explicit `@relation` name. The names identify the domain pair and purpose:
  - `UserEmailVerificationTokens`, `UserPasswordResetTokens`, `UserBookings`, `UserAttendees`, `UserCancellationRequests`, and `UserReviews`: the matching `User` collections.
  - `EventOrganiser`, `EventCategory`, `EventImages`, `EventAgendaItems`, `EventTicketTypes`, `EventBookings`, `TicketEvent`, and `EventReviews`: event ownership, classification, or dependent content.
  - `TicketTypeBookingItems` and `TicketTypeTickets`: ticket-type associations that may be detached without losing historical data.
  - `BookingItems`, `BookingAttendees`, `BookingTickets`, `BookingPayments`, `BookingPaymentEvents`, and `BookingCancellationRequests`: booking history and related operations.
  - `TicketBookingItem` and `TicketAttendee`: ticket-to-item and ticket-to-attendee associations.
  - `PaymentEvents` and `PaymentRefunds`: payment audit and refund collections.
  - `AuditLogAdminUser`: the optional administrator who performed an audited action.

## Delete and history policy

| Relation | Delete behavior | Reason |
| --- | --- | --- |
| Event to organiser/category | Restrict | Keep event ownership and classification valid. |
| Event to booking/ticket/ticket type | Restrict | Preserve booking, inventory, and issued-ticket history. |
| Booking to items, attendees, tickets, payments, and cancellation requests | Restrict | Do not erase commercial or operational records through a booking delete. |
| Ticket type to booking item/ticket | Set null | Preserve ticket-name and price snapshots after a ticket type is removed. |
| User to booking, attendee, review, and cancellation request | Set null | Permit account removal without erasing business history. |
| User to verification/reset token | Cascade | Tokens have no value after their owner is removed. |
| Payment to payment event | Set null | Preserve webhook/verification audit events if a payment association is removed. |
| Admin user to audit log | Set null | Retain audit history if an administrator is removed. |
| Event to images and agenda items | Cascade | These are dependent presentation details, not financial records. |

Important operational and financial records should be archived or status-changed instead of hard-deleted.

Organisers and categories can be deactivated and reactivated. Deletion is allowed only when no events reference the record; API checks provide a clear conflict response and the database `Restrict` relation remains the final safeguard. The S05 migration adds `Organiser.isActive`; `EventCategory.isActive` already existed.

## Administrator seed

Set `ADMIN_SEED_NAME`, `ADMIN_SEED_EMAIL`, and `ADMIN_SEED_PASSWORD` only in the environment used for `npm run db:seed`. Seed validation rejects missing values, malformed email addresses, short/common passwords, and passwords containing the email name. Passwords are stored as `scrypt$16384$8$1$<salt-base64url>$<derived-key-base64url>` hashes. Re-running the seed is idempotent and does not reset an existing administrator password.

## Database integration test

For relation CRUD checks, set `TEST_DATABASE_URL` to an isolated PostgreSQL database whose name contains `test` or `throwaway`, apply the migrations to that database, then run `npm run test:db`. The test verifies that deleting a ticket type detaches—but does not erase—the booking item's historical name and price snapshot, and that deleting an organiser or category referenced by an event is restricted. It skips during the normal test suite when no test database is configured.
