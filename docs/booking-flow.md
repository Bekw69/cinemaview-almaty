# Booking lifecycle

```mermaid
stateDiagram-v2
    [*] --> HELD: Reserve free seats
    HELD --> HELD: Replace the same number of seats
    HELD --> CANCELLED: Cancel
    HELD --> EXPIRED: Deadline reached
    HELD --> CONFIRMED: Simulated payment
```

## One seat, one buyer

A write runs at READ COMMITTED. An owner hash and request UUID identify a command. A concurrent duplicate waits for the first transaction. Matching retries receive the saved response. Different input under the same key produces `KEY_REUSED`.

Creation takes a transaction-scoped advisory lock for the guest before counting active seats across shows. The next statement sees prior committed holds. A guest can hold up to ten seats. Rotating guest tokens bypasses the per-guest limit.

The database locks the selected inventory rows in UUID order. A second buyer waits and rechecks availability after the winner commits. The API uses database time, caps the hold at five minutes or show start and calculates the amount from the stored price.

## View and move

The browser places the Three.js camera at the selected seat coordinates plus eye height. The 3D view has no authority over availability. A replacement requires the current version and the same number of seats. The service locks the booking and the union of old and new seat IDs. It checks expiry again after waiting. Any conflict rolls back the whole change. A successful move increments the version and preserves the deadline.

The expiry task claims batches of up to 100 due bookings with `SKIP LOCKED`. Release targets only inventory still held by that booking. A delayed cleanup cannot free a replacement owner's seat.

## Confirm and collect

Confirmation verifies ownership and version, marks inventory SOLD and records the payment and outbox event in the same transaction. A confirmed order can precede its tickets. Reloading the order retrieves the tickets once the worker catches up.

Malformed or unsupported events go to `failed_events`. Retryable handler failures get three retries at one-second intervals before quarantine. If quarantine storage also fails, the error propagates so the offset cannot advance silently. Investigate the cause and reconcile the saved confirmation before replay. Quarantine alone does not issue the missing ticket.
