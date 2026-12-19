# Security

Use this guide to route security work and select controls for the actual
threat model, platform, and data. It is not a universal pre-launch checklist
or a security certification. Load `backend.md`, `backend-detail.md`,
`frontend.md`, `database.md`, `lgpd.md`, or `operations.md` for the matching
boundary.

## Baseline

- Never commit credentials. Prefer a secret manager or workload identity.
  Use environment variables only when deployment protects delivery, access,
  logs, and rotation; they are a delivery mechanism, not a vault. Revoke
  credentials exposed in source or history.
- Authenticate and authorize each protected server operation. Derive identity
  from trusted context, check resource ownership, and allow-list writable fields.
- Treat external input as untrusted; validate schemas/domain constraints at
  boundaries and minimize returned data and production errors.
- Use SQL bind parameters for values. For subprocesses, use fixed executables
  and argument arrays instead of shell-built command strings. For templates,
  use context-aware output encoding and an allow-list sanitizer only when raw
  HTML is required. These are distinct injection boundaries.
- Hash passwords with an established, password-specific KDF from a maintained
  library; never store plaintext or use a fast general-purpose hash. Verify
  parameters against current platform guidance.
- Check dependency identity, source, lockfile, and known vulnerabilities;
  review updates and release provenance.
- Apply rate limits, bot controls, CSRF, CORS, SSRF, upload checks, and security
  headers as the endpoint requires. Provide accessible alternatives to abuse
  challenges.
- For browser applications, tailor CSP. Use SRI for immutable third-party
  resources when supported; document threat-based exceptions. SRI does not
  replace CSP.

## Verification profiles

Select requirements that fit the system and record the evidence, owner, and
exceptions. Do not copy a framework wholesale or claim compliance from a scan.

| Scope | Reference | Evidence to retain |
|---|---|---|
| Web/API | [OWASP ASVS 5.0.0](https://asvs.owasp.org/) (stable 30 May 2025); select applicable requirements and level. | Requirement IDs mapped to test/review evidence, result, edition, and exception. |
| Development lifecycle | [NIST SP 800-218 SSDF 1.1](https://csrc.nist.gov/pubs/sp/800/218/final) (final 3 February 2022); select applicable practices. | Threat/design and code reviews, CI, dependency/release provenance, and vulnerability-response evidence. |

For either profile, verify the current official edition and applicability when
the assessment is performed. These references organize evidence; they do not
replace project-specific threat modeling, legal review, penetration testing,
or required independent assessment.

## Source review

Owner: Ironclad maintainers. Checked 19 December 2026; confirm the official
edition and publication status during each use, and review this section at
least annually or when either source changes. ASVS version 5.0.0 is the edition
identified above; NIST SP 800-218 v1.1 is the final edition identified above.

## Related guidance

`backend.md` and `backend-detail.md` cover server boundaries and HTTP risks;
`frontend.md` covers rendering; `database.md` covers persistence and RLS;
`lgpd.md` covers personal data; `operations.md` covers infrastructure,
credentials, deployment, and release controls; `quality-gate.md` covers checks.
