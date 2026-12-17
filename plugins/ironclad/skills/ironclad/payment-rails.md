# Payment rails

Use for Pix or card flows, including authorization, settlement, refunds, mandates, disputes, and receivables. These controls are design guidance, not proof of regulatory, scheme, or PCI DSS compliance. Verify the current primary source, effective date, and applicable participant/contract before implementing a rule that depends on a regulation or scheme requirement. Items marked `Verify` in this inventory are not prescriptive until that check is recorded.

## Pix

| Rule | Source named in the implementation brief | Design control |
|---|---|---|
| P1, P2 | BCB Pix API; Manual de Padrões | Reuse the cobrança `txid` on retry, persist it before calling the PSP, and enforce the documented format and uniqueness scope. Do not invent a BCB idempotency header. |
| P3, P4, P5 | Manual de Padrões / BR Code; Manual de Segurança SFN Vol. II | Parse BR Code as bounded TLV with integrity checks; resolve dynamic QR details from the authenticated resource and validate its signature and expiry, not caller-supplied embedded values. `Verify`: static `txid` bounds, QR/JWS details, and exact manual edition. |
| P6, P7 | Manual de Padrões; Requisitos Mínimos de Experiência | Do not assume a dynamic QR is single-use. Reconcile each receipt by `endToEndId`; define excess-payment handling and retain the E2E reference for receipt, reconciliation, refund, and MED. |
| P8 | BCB Pix API and the contracted PSP's webhook specification | Authenticate each webhook by the PSP's documented mechanism, deduplicate by event identity, acknowledge promptly, and reconcile through an authoritative query. Do not assume one universal HMAC contract. `Verify`: body canonicalization, signature algorithm, timestamp tolerance, and replay window per provider. |
| P9, P10 | Pix Regulation, art. 35; Manual de Tempos | Represent pending, analysis, cautionary block, rejection, and settlement separately. A timeout leaves the outcome unknown; query before retrying a debit. `Verify`: cited time windows, timeout thresholds, and current editions. |
| P11, P12, P13, P14 | BCB rules on Pix limits, including Res. BCB 142/2021 and applicable instructions | Read effective account/participant limits rather than hardcoding a national daytime ceiling. Model time zone and cumulative windows; apply delayed activation and device-specific limits only after source verification. `Verify`: amounts, hours, delay, device cap, and cited instrument numbers. |
| P15, P16, P17 | Pix Regulation; DICT Operational Manual | Validate key format and ownership rules by key type; restrict DICT lookups to a justified payment purpose, prevent enumeration, and preserve portability. `Verify`: key counts, article references, and portability deadlines. |
| P18, P19, P20 | Pix Regulation, arts. 40–41-D, as amended by Res. BCB 559/2026; Pix API; DICT Manual; participant guidance | Keep ordinary refund, MED, and card chargeback as distinct workflows. Make refunds idempotent, bounded by the original amount, and explicit about insufficient funds. Apply MED only to eligible cases and track its process separately. `Verify`: deadlines, eligibility wording, and current manual version. |
| P21, P22 | Pix Regulation, arts. 11-Q–11-V; Res. BCB 402/2024; IN BCB 513/2024 as amended by IN BCB 743/2026 | Require an explicit, current mandate with recipient, amount ceiling, frequency, and validity; reject debits outside its terms. `Verify`: participant eligibility, lead times, effective dates, and current detailed operating procedure. |
| P23, P24 | Manual de Segurança do SFN Vol. II, version 6.01 (9 Nov 2026); BCB Pix API and PSP contract | Use the applicable authenticated channel, certificate and credential controls, minimum scope, and managed secret storage. `Verify`: TLS floor, signature requirements, certificate types, API version, and provider-specific webhook/security contract. |
| P25 | LGPD, art. 48; applicable Pix Regulation | Minimize and mask personal data, set purpose-based retention, and route incident handling through the applicable legal and contractual process. `Verify`: current Pix incident duties and lawful basis per operation. |
| P26 | Manual de Tempos | Set service objectives by stage using percentiles and protect provider deadlines with bounded internal queues. `Verify`: cited percentile thresholds, measurement boundary, and effective manual version. |

## Cards

| Rule | Source named in the implementation brief | Design control |
|---|---|---|
| C1 | Lei 12.865/2013; Res. BCB 150/2021 and 246/2022; PCI DSS | Label each control by its actual source: BCB/CMN, card scheme, contract, or PCI DSS. Do not attribute cardholder-data rules to the BCB. |
| C2, C3, C4 | PCI DSS v4.0.1, Req. 3 and 8 | Do not retain CVV, PIN/PIN block, or full track data after authorization. Prefer hosted checkout and processor tokenization; protect stored PAN and keys under the applicable PCI scope. `Verify`: current requirement numbering and wording against PCI SSC material. |
| C5 | Current Visa/Mastercard rules and acquirer contract | Model scheme reason codes, evidence, and deadlines from the applicable current rulebook and contract; maintain an internal deadline buffer. `Verify`: scheme-specific time limits; do not copy secondary-source approximations as universal rules. |
| C6 | Scheme rules and Res. BCB 150/2021 | Keep authorization, capture, clearing, settlement, and reversal as separate states; do not book settlement on authorization alone. |
| C7, C8 | Res. BCB 150/2021, 522/2025; Res. BCB 264/2022; Res. CMN 4.734/2019 | Where applicable to the institution and flow, reconcile centralized settlement and registered receivables, including ownership, liens, and participant responsibilities. `Verify`: applicability, current instrument text, and effective dates. |
| C9, C10, C11 | Res. BCB 246/2022; Res. BCB 80/2021; Lei 12.865/2013 and applicable arrangement rules | Distinguish interchange from the merchant discount rate, apply rate ceilings only to their defined transaction classes, enforce the institution's authorized role, and preserve applicable interoperability/non-discrimination duties. `Verify`: current scope, exceptions, and arrangement rules. |
| C12 | `finance.md`; applicable scheme contract | Use exact monetary arithmetic and name the business time zone and business-day calendar for contractual settlement dates. |

Related: `finance.md`, `telemetry.md`, `security.md`, `lgpd.md`, `resilience.md`, `database.md`.
