---
paths:
  - "**/*.{tsx,jsx,vue,svelte,astro,html,css,scss}"
  - "**/{frontend,client,web,components,hooks,composables,stores,pages,screens,views,ui}/**"
  - "**/*.component.ts"
  - "**/*-{api,page,screen,dialog,form}.{ts,js}"
---

# Front-end rules

These add to `CLAUDE.md`, which still applies.

## Do not trust the back end

- Check the status and validate the shape of the response before using it. A field may be missing, be `null` or change type.
- Always handle every state: loading, empty, error, no permission and success. Never leave a blank screen.
- Set a timeout, and handle an API that is down, slow or answers out of order.
- Show text from the API as text, never as HTML. Only use a received link if it is `https:`; for redirects, also check that the destination is allowed.
- Only show "saved" after the server confirms. If the screen gets ahead of the server, roll back on error.

## Security on the screen

- **HTML:** do not insert user content as HTML (`innerHTML`, `dangerouslySetInnerHTML`, `v-html`, `{@html}`) without sanitizing it.
- A variable with a public prefix (`NEXT_PUBLIC_`, `VITE_` and similar) goes to the browser. Never put a secret in it.
- Do not keep a session token in `localStorage` or `sessionStorage`.
- A hidden button, a disabled field or a route guarded in the browser helps the user, but is not security.

## Works for everyone

- Use the element made for the job: `button` for actions, `a` for links, `label` for fields, headings in order. Do not turn a `div` into a button.
- Everything works with the keyboard alone, in a logical order and with visible focus.
- When a dialog opens, focus goes into it and `Esc` closes it. When it closes, focus returns to where it was.
- Images have useful `alt` text, or an empty one if they are only decoration. Messages that appear later are announced with `role="status"` or `role="alert"`.

## State

- Keep each piece of information in one place. Compute the rest from it instead of copying it.
- Filters, page and search go in the URL, so the person can go back, reload and share. Never put personal data there.
- Disable the button after the first click on a sending action, and keep what was typed if it fails.

## Code

- **Templates (Vue, Svelte, Angular and similar):** compute the state first, in code, and render one block per state, each with its own explicit condition.
