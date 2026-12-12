"use client";

import { useMemo, useRef, useState } from "react";
import { createBooking, type EventSummary } from "../lib/api";

type Attendee = {
  name: string;
  email: string;
};

export function FreeBookingFlow({
  event,
}: {
  event: EventSummary;
}) {
  const freeTickets = event.ticketTypes.filter(
    (ticket) => ticket.priceMinor === 0 && ticket.isActive,
  );
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [step, setStep] = useState<"tickets" | "attendees" | "review" | "confirmed">("tickets");
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [attendees, setAttendees] = useState<Attendee[]>([]);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState<Awaited<ReturnType<typeof createBooking>>["booking"] | null>(null);
  const submittingRef = useRef(false);
  const idempotencyKey = useRef(
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
  );

  const selectedItems = useMemo(
    () =>
      freeTickets
        .filter((ticket) => (quantities[ticket.id] ?? 0) > 0)
        .map((ticket) => ({
          ticket,
          quantity: quantities[ticket.id] ?? 0,
        })),
    [freeTickets, quantities],
  );
  const totalQuantity = selectedItems.reduce(
    (total, item) => total + item.quantity,
    0,
  );

  function setQuantity(ticketId: string, quantity: number, max: number) {
    const min = freeTickets.find((ticket) => ticket.id === ticketId)?.minPerBooking ?? 1;
    const next = Math.max(0, Math.min(max, quantity));
    setQuantities((current) => {
      const updated = { ...current, [ticketId]: next };
      if (next === 0) delete updated[ticketId];
      const nextTotal = freeTickets.reduce(
        (total, ticket) => total + (updated[ticket.id] ?? 0),
        0,
      );
      setAttendees((currentAttendees) =>
        Array.from({ length: nextTotal }, (_, index) =>
          currentAttendees[index] ?? {
            name: index === 0 ? customerName : "",
            email: index === 0 ? customerEmail : "",
          },
        ),
      );
      return updated;
    });
    void min;
  }

  function updateAttendee(index: number, field: keyof Attendee, value: string) {
    setAttendees((current) =>
      current.map((attendee, attendeeIndex) =>
        attendeeIndex === index ? { ...attendee, [field]: value } : attendee,
      ),
    );
  }

  async function submitBooking() {
    if (submittingRef.current || selectedItems.length === 0) return;
    submittingRef.current = true;
    setSubmitting(true);
    setError("");
    try {
      const result = await createBooking({
        eventId: event.id,
        customerName,
        customerEmail,
        customerPhone,
        idempotencyKey: idempotencyKey.current,
        items: selectedItems.map(({ ticket, quantity }) => ({
          ticketTypeId: ticket.id,
          quantity,
        })),
        attendees,
      });
      setConfirmation(result.booking);
      setStep("confirmed");
    } catch (submissionError) {
      setError(
        submissionError instanceof Error
          ? submissionError.message
          : "The booking could not be created.",
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  if (freeTickets.length === 0) return null;

  if (step === "confirmed" && confirmation) {
    return (
      <section className="booking-panel booking-confirmation" aria-live="polite">
        <p className="booking-kicker">Booking confirmed</p>
        <h2>You’re on the list.</h2>
        <p>
          Your tickets have been issued to <strong>{confirmation.customerEmail}</strong>.
        </p>
        <div className="booking-reference">
          <span>Booking reference</span>
          <strong>{confirmation.reference}</strong>
        </div>
        <div className="issued-tickets">
          {confirmation.tickets.map((ticket) => (
            <div key={ticket.code}>
              <span>Ticket</span>
              <code>{ticket.code}</code>
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className="booking-panel">
      <div className="booking-heading">
        <p className="booking-kicker">
          {step === "tickets" ? "Reserve free entry" : step === "attendees" ? "Attendee details" : "Review booking"}
        </p>
        <h2>{step === "tickets" ? "Choose your tickets" : step === "attendees" ? "Who’s coming?" : "One last check"}</h2>
      </div>

      {step === "tickets" && (
        <div className="booking-ticket-list">
          {freeTickets.map((ticket) => {
            const remaining = Math.max(
              0,
              ticket.quantityAvailable -
                ticket.quantitySold -
                ticket.quantityReserved,
            );
            const max = Math.min(ticket.maxPerBooking, remaining);
            const quantity = quantities[ticket.id] ?? 0;
            return (
              <div className="booking-ticket-row" key={ticket.id}>
                <div>
                  <h3>{ticket.name}</h3>
                  <p>{remaining > 0 ? `${remaining} remaining` : "Sold out"}</p>
                </div>
                <strong>Free</strong>
                <div className="quantity-control" aria-label={`Quantity for ${ticket.name}`}>
                  <button
                    type="button"
                    aria-label={`Decrease ${ticket.name}`}
                    disabled={quantity <= 0}
                    onClick={() => setQuantity(ticket.id, quantity - 1, max)}
                  >
                    −
                  </button>
                  <span>{quantity}</span>
                  <button
                    type="button"
                    aria-label={`Increase ${ticket.name}`}
                    disabled={quantity >= max}
                    onClick={() => setQuantity(ticket.id, quantity + 1, max)}
                  >
                    +
                  </button>
                </div>
              </div>
            );
          })}
          {error && <p className="booking-error">{error}</p>}
          <button
            type="button"
            className="booking-primary"
            disabled={totalQuantity === 0}
            onClick={() => setStep("attendees")}
          >
            Continue
          </button>
        </div>
      )}

      {step === "attendees" && (
        <form
          className="booking-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (customerName.trim().length < 2 || !customerEmail.includes("@")) {
              setError("Enter the booking name and a valid email address.");
              return;
            }
            if (attendees.some((attendee) => attendee.name.trim().length < 2)) {
              setError("Add a name for every attendee.");
              return;
            }
            setError("");
            setStep("review");
          }}
        >
          <label>
            Booking name
            <input
              value={customerName}
              onChange={(event) => setCustomerName(event.target.value)}
              autoComplete="name"
              required
            />
          </label>
          <label>
            Booking email
            <input
              type="email"
              value={customerEmail}
              onChange={(event) => setCustomerEmail(event.target.value)}
              autoComplete="email"
              required
            />
          </label>
          <label>
            Phone <span>Optional</span>
            <input
              value={customerPhone}
              onChange={(event) => setCustomerPhone(event.target.value)}
              autoComplete="tel"
            />
          </label>
          {attendees.map((attendee, index) => (
            <fieldset key={index}>
              <legend>Attendee {index + 1}</legend>
              <label>
                Name
                <input
                  value={attendee.name}
                  onChange={(event) => updateAttendee(index, "name", event.target.value)}
                  required
                />
              </label>
              <label>
                Email <span>Optional</span>
                <input
                  type="email"
                  value={attendee.email}
                  onChange={(event) => updateAttendee(index, "email", event.target.value)}
                />
              </label>
            </fieldset>
          ))}
          {error && <p className="booking-error">{error}</p>}
          <div className="booking-actions">
            <button type="button" className="booking-secondary" onClick={() => setStep("tickets")}>
              Back
            </button>
            <button type="submit" className="booking-primary">Review booking</button>
          </div>
        </form>
      )}

      {step === "review" && (
        <div className="booking-review">
          <dl>
            <div><dt>Booking for</dt><dd>{customerName}</dd></div>
            <div><dt>Email</dt><dd>{customerEmail}</dd></div>
            <div><dt>Tickets</dt><dd>{totalQuantity}</dd></div>
            <div><dt>Total</dt><dd>Free</dd></div>
          </dl>
          {selectedItems.map(({ ticket, quantity }) => (
            <p className="booking-review-line" key={ticket.id}>
              <span>{quantity} × {ticket.name}</span>
              <strong>Free</strong>
            </p>
          ))}
          {error && <p className="booking-error">{error}</p>}
          <div className="booking-actions">
            <button type="button" className="booking-secondary" onClick={() => setStep("attendees")}>
              Edit
            </button>
            <button
              type="button"
              className="booking-primary"
              disabled={submitting}
              onClick={submitBooking}
            >
              {submitting ? "Confirming…" : "Confirm free booking"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
