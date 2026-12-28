---
paths:
  - "**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs,vue,svelte,astro,rs,go,py,java,kt,cs,php,rb,swift,dart,c,cpp}"
---

# Design pattern rules

A pattern is an answer to a problem. Start from the problem, never from the name of the pattern. The simplest code that works needs none.

## Before using one

1. Say in one sentence which problem exists **today**. "It may change later" is not a problem.
2. Look at how the project already solves the same problem, and do it the same way. Two solutions for one problem are worse than one imperfect solution.
3. Check the language, the framework and the installed libraries: many patterns are already there. `reuse.md` gives the order.
4. Try a function first. Most classic patterns were made for languages where everything is a class.

## From the problem to the solution

| Problem today                                               | Simple solution                                                                             | Not worth it when                               |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Several ways to do the same thing, chosen by a value        | A map from the value to a function; `match` in Rust (Strategy)                              | There are two cases: an `if` with an early exit |
| An outside service has its own format, names or errors      | One file that calls it and translates it to the project's terms (Adapter)                   | It already speaks the project's terms           |
| Several parts must know that something changed              | A list of functions to call, or the framework's own state (Observer)                        | Only one part cares: call it directly           |
| Something has steps or states that must not mix             | A union with one shape per state, an `enum` with data in Rust (State)                       | It is only on or off                            |
| One connection or configuration for the whole application   | A value created once and passed to who needs it, or exported by its module (Singleton)      | Each request or test needs its own              |
| Creating something takes several steps or choices           | A function with a clear name, such as `createInvoice` (Factory)                             | An object literal says the same                 |
| Many optional settings                                      | An options object with defaults; a builder in Rust (Builder)                                | There are three or fewer                        |
| The same extra step around many operations, such as logging | The framework's middleware, or a function that receives another one (Decorator)             | It happens in one or two places                 |
| One user action needs several parts in order                | One function that calls them, with the order visible (Facade)                               | It would only call one of them                  |
| Business rules mixed with the database                      | Functions such as `findOpenOrders` in one file, with the rules apart from them (Repository) | It would only repeat the ORM, method by method  |

## Limits

- Never add a pattern only to look professional, to prepare for the future or to make a test easier to fake.
- Do not combine two patterns for one problem. If one is not enough, the problem may be another.
- Prefer composition to inheritance. Extend a class only when the framework asks for it.
- Create an interface for behavior, or a trait, when there are two real implementations. A fake for tests does not count as the second.
- Name the code after its subject, not the pattern: `shipping-prices.ts`, not `ShippingStrategyFactory`. Follow the framework when it asks for a name.
- If a pattern makes the code harder to follow than the problem it solves, take it out.
- When you use one, tell the user in one line which problem it solves. Ask first when it adds a new layer to the whole project.

## Examples

These files are in the repository of the rules. A project that copied only the rules does not have them.

- **Map of functions:** `VEHICLE_DRAWINGS` in `examples/ferry-booking/isometric-ferry.ts`. A new vehicle is one more line, and the code that draws does not change.
- **Telling who cares:** `subscribe` in `examples/agent-test/app/state/store.ts`. The state changes in one place and the page updates itself.
- **Closed list of states:** `Situation` in `examples/agent-test/app/state/app-state.ts`. A case is running, failed, untested or passed, never two at once.
