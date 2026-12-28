---
paths:
  - "**/*.{sql,prisma}"
  - "**/{schema,schemas,models,money,price,prices,dates}.*"
  - "**/{migrations,db,database,models,entities,repositories,schema,schemas}/**"
  - "**/*{.,-}repository.*"
---

# Data rules

## Database

- Put the guarantees in the database too: required, unique, foreign key and allowed range. The code can fail; the constraint does not.
- Changes that only make sense together go in one transaction. Keep it short and never call an external API inside it.
- When two people can edit the same record, detect the conflict, for example with a version column. Do not silently overwrite.
- A public ID must not be guessable, such as a UUID. This does not replace the permission check.

## Migrations

- Every change to the structure is a versioned migration. Never edit one that has already run; create another.
- Change in steps that keep the old version working: add the new, copy the data, switch the code and only then remove the old.
- On a large table, avoid locking writes. In PostgreSQL, use `CREATE INDEX CONCURRENTLY`.
- Before deleting or converting data, confirm that there is a backup that can be restored, and ask the user.

## Dates and money

- Store moments in UTC and convert only when showing them. For a future appointment, also store the time zone of the place.
- A date without a time, such as a birthday, is only a date. Do not turn it into a timestamp: it can move by a day.
- Use the platform or a maintained library for date math. In JavaScript, `Temporal` is recent; check whether the project's browsers and runtime support it.
- Money is an integer in the smallest unit of its currency, such as cents, stored with the currency. Some currencies have no cents. Format it only when showing it.

## Personal data

- Collect only what the feature needs, and be able to say what each field is for.
- The person can see, correct and delete their data, as the LGPD requires. Plan this from the start, including copies, files and logs.
- Define how long the data is kept. Never put personal data in URLs, logs or tests.
- Sensitive data, such as health, documents and biometrics, needs extra protection. Ask the user before storing it.
