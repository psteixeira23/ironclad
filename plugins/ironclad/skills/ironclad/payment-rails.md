# Payment rails

For Pix or card flows. This is design guidance, not proof of regulatory,
scheme, or PCI DSS compliance. Load `payment-rails-detail.md` only for the
Pix or card control being implemented; verify its current source, effective
date, and participant/contract before relying on a regulatory rule. Items
marked `Verify` are not prescriptive until checked.

## Webhooks (P8)

Verify the contracted provider's documented signature before lookup or
mutation. Atomically deduplicate by provider event ID and bind its payload
to the `txid`/charge. A replay after refund is a no-op; reuse of an event ID
for another charge conflicts. Acknowledge promptly and reconcile unknown
outcomes authoritatively. Do not assume a universal HMAC contract. Verify
canonicalization, algorithm, timestamp tolerance, and replay window per PSP.

## On-demand controls

- Pix: `payment-rails-detail.md` rules P1–P26.
- Cards: `payment-rails-detail.md` rules C1–C12.

Related: `finance.md`, `telemetry.md`, `security.md`, `lgpd.md`, `resilience.md`, `database.md`.
