# Reuse before you build

Writing something by hand is the last option, not the first. Before creating a class, hook, helper, component or service, look for it in this order and stop at the first that fits:

1. **This project:** search by what it does, not only by the name you would give it.
2. **The language and platform:** standard library, browser API, HTML and CSS.
3. **The framework:** open the official documentation for the installed version and search for the feature.
4. **The libraries already installed:** they often do more than the project uses today.
5. **A well-known, modern and maintained library.**
6. **Your own code**, only when nothing above fits. Say in one line what you looked for and why it did not fit.

Create a class only when it keeps state together with behavior, or when the framework asks for one. Otherwise, a function is enough. The same goes for CSS: use the project's tokens, utilities and components before inventing a class.

## Do not write these by hand

Encryption, login and sessions, HTML sanitization, schema validation, dates and time zones, parsing of formats such as CSV, Markdown or HTML, accessible menus, dialogs and comboboxes, drag and drop, rich text editors, charts, PDF files, job queues and database migrations.

These look simple and hide many edge cases. Use the framework's feature or a maintained library.

## When a library is not worth it

- The platform already does it, or it takes a few clear lines that are easy to test.
- The project would use a tiny part of a large package.
- The project already has a library for the same job. Do not add a second one.

## How to choose

Compare two or three options with **current** data from the registry and the repository, never from memory:

- **Alive:** a recent stable release, issues and pull requests being answered, and more than one maintainer. A small, finished library may release rarely; look for unanswered bugs instead.
- **Not deprecated or archived:** check `bun info <package>` or `cargo info <crate>`, and the repository page. Do not trust `time.modified` in the npm registry: it changes even in abandoned packages.
- **Compatible:** supports the installed versions of the language and framework, with types included.
- **Safe and light:** no known vulnerability, acceptable license, few dependencies and reasonable size.
- **Well used:** good documentation and real adoption. Popular but abandoned loses to smaller but maintained.

Tell the user which one you chose and why. Ask first when it is paid, large, hard to remove later or replaces something the project already uses. Then follow `dependencies.md` to install it.
