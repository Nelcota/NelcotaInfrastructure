---
paths:
  - "**/*.{rs,go,py,java,kt,cs,php,rb,sql,prisma}"
  - "**/{api,server,backend,routes,controllers,services,middleware,migrations,db,database,auth,jobs,workers}/**"
  - "**/{route,routes,server,main,config,middleware,proxy,actions,+server}.{ts,js}"
  - "**/*{.,-}{server,controller,service,repository,resolver,guard,route,routes}.{ts,js}"
---

# Back-end rules

These add to `CLAUDE.md`, which still applies.

## Do not trust the front end

- Anyone can call the API directly, without going through the screen. A hidden button, a disabled field or a route guarded in the browser is not security.
- Validate format, size, limits and business rules again, even if the screen already did.
- Price, total, discount, balance, role and record owner are computed or fetched on the server. Never accept them from the browser.
- The user's identity comes from the verified session, never from a `userId` sent in the request.
- Accept only the expected fields, one by one. Never save the whole request body to the database.
- Return only the fields the screen needs. Hiding data in the front end after sending it does not protect it.
- An operation that must not repeat, such as a payment or an order, must survive a double click and a resend without duplicating.

## Do not trust other services

Verify the signature of every webhook, and validate every message from a queue, microservice or third-party API. Being on the internal network does not make anyone trustworthy.

## Protecting the server

- **Passwords:** Argon2id, from a well-known library. Keep bcrypt only in a system that already uses it: it ignores what comes after 72 bytes. Never write your own cryptography.
- **Session:** cookie with `HttpOnly`, `Secure` and `SameSite`. Do not keep a session token in `localStorage`. Protect routes that change data against CSRF.
- **Abuse:** limit attempts and volume on login, sign-up, password recovery, uploads, public routes and anything that costs money, such as AI calls.
- **Configuration:** HTTPS, CORS only for known origins, security headers on, debug mode off in production and no default passwords.
- **Logs:** record logins, permission failures and admin actions, without passwords, tokens or personal data.

## The API

- Use the right method and status code, and one error format for the whole API: a stable code, a clear message and the field with the problem.
- Every list has pagination and a maximum size.
- Do not break who already uses the API. Add fields instead of renaming or removing them; if it must break, create a new version.

## Running in production

- Validate the configuration when the application starts. If a required variable is missing, stop with a clear message.
- Write structured logs with a request ID, so a problem can be followed from start to end.
- Have a health check, and alerts for errors and slowness in what matters most.
- When shutting down, stop accepting requests and finish the ones in progress.
- If a secondary service fails, the main function keeps working. Say what is unavailable.
- Every release can be undone quickly.

## When the product uses AI

- The model's answer is untrusted input: validate it before using it in SQL, HTML, a command or a decision.
- A prompt is not access control. Check permission in code, with the rights of the user who asked.
- Give the model only the tools and data it needs. An irreversible action, such as paying, deleting or sending, needs a person's confirmation.
