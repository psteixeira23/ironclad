# Backend

For service/API behavior. Keep validation, authorization, and business rules at
server boundaries. Load `backend-detail.md` only for the matching concern;
`security.md` remains the trust-boundary overlay.

## Identity and authorization

Derive identity from authenticated server context and check ownership on every
resource operation. Treat bearer tokens as opaque keys: resolve them with a
`Map` or prototype-free registry, never ordinary object lookup; reject
`__proto__`, `constructor`, and `toString` as identities. Validate inputs on
the server, allow-list writable fields, and enforce value domains. If an
operation requires a value to be strictly positive, reject zero and negatives.

## Detail by topic

Load `backend-detail.md` for request/response contracts, error handling, HTTP
semantics, sessions, CSRF, CORS, outbound requests, dynamic code, uploads, or
path validation. Avoid loading it for unrelated service changes.

Related: `security.md`, `database.md`, `architecture.md`, `testing.md`.
