---
paths:
  - "**/*.{tsx,jsx,vue,svelte,astro,html,css,scss,sass,less}"
  - "**/tailwind.config.*"
---

# Design rules

A design looks AI-made when nobody chose anything: the default font, the default purple, the default cards. Every visual choice needs a reason that comes from this product and its users.

Avoiding the commonplaces below is only half of the work. A screen that is correct and bland has also failed: it needs a grid, a hierarchy and one idea of its own.

## Before drawing

1. If the project has a design system, brand or finished screens, follow them. They win over this file.
2. If there is none, use the house style below and write one or two sentences: who uses this screen, what they came to do and what mood fits. Take colors, type and images from that subject.
3. Choose a small set and reuse it everywhere: one or two typefaces, one main color, one accent, neutrals, one spacing scale and one corner radius.
4. **Study before drawing.** Open the user's reference, or find two or three finished products of high quality. Look at them in the browser and write down how they work: type sizes and weights, grid, spacing, tones, depth of the buttons, style of the drawings.
5. Use what you learned to make something new. Do not copy the reference's code, brand, texts or exact layout.
6. Change only what was asked. For a variation, create a new version next to the old one.

## House style

The user approved the look of `examples/ferry-booking/isometric.html`. It is the default for new screens. Open it before drawing. Import `design/base.css`, which brings the page frame, titles, buttons and the values of `design/tokens.css`, instead of inventing new ones. The corners of the ferry are tighter than the house style: take the corners from the tokens. `examples/agent-test/conversation/conversation.html` shows the same style with another subject, accent and layout. If the project does not have these examples, `design/` and this file are enough.

- **One stylesheet per page.** The CSS of the screen starts with `@import` of `design/base.css`, and the HTML has a single `<link>` to it. With two links, the development server of Bun 1.5 can apply them in the wrong order and hide the colors of the screen.
- **Load the font.** `design/tokens.css` only names Geist. Without loading it, each computer shows a different font:

  ```html
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link
    rel="stylesheet"
    href="https://fonts.googleapis.com/css2?family=Geist:wght@300..600&display=swap"
  />
  ```

These points were written for a screen with a single task. In a complete system, the section **Complete system** wins where they differ.

**Keep in every screen**

- Dark, solid background, text in three tones of gray and a single accent, used only for what the person chose.
- Geist in weight 300 for titles and large numbers. The second line of the title may be softer.
- Thin lines that show the grid and separate the main sections. Inside a section, use space instead of lines, so they do not form boxes.
- Soft shapes: rounded panels, choices, bars and markers, with concentric corners. One or two panels per screen at most; the rest stays open.
- The most important information in large numbers, and one filled button per area, with the depth defined in the tokens.
- A main control or drawing with the shape of the subject, which responds to each choice.

**Change in every product**

- The accent, the drawing and the main idea come from its own subject. A clinic does not get a ferry, a parking map or the same blue.
- The order and size of the sections follow the task. Do not repeat the layout of the example.
- If the product needs a light background, keep the same structure, create the light values in the tokens and measure the contrast again.

## Organization

- Before drawing, write the questions the person asks, in order: how is it going, what is wrong, what do I do now, where is the proof. The screen answers them in that order, from top to bottom.
- On a phone, the task comes before the drawing. A drawing that only illustrates goes after it, gets smaller or leaves.
- The result and the recommended action fit in the first screen. Nobody should scroll to learn that something failed.
- The biggest element is the most important information, not the most curious one, such as a clock or a counter.
- Put an explanation beside what it is about: the correction next to the wrong sentence, the error next to the field. Do not make the eyes jump between areas.
- Show content whole when it is short. Do not hide a conversation or a list behind a control that reveals one item at a time.
- If two steps always come together, such as adding a rule and testing again, make them one button.

## Complete system

A single task, such as booking a ferry, can be one page. When the person comes back every day and works with many records, build the whole system. The example is `examples/agent-test/app/`.

- **Colors** come from `design/system-colors.css`, measured in a picture the user sent. Neutral dark grays, green for the current page and what is right, amber for what needs attention, white for the chosen filter and the main button. Import it after `base.css` and do not invent others. A screen with a single task keeps its own accent.
- **Panels** may repeat here: one per table, result or rule. Do not put one inside another.
- **Side menu** with the main sections, the current one marked and a count only for what needs attention. It collapses to icons and remembers it. On a phone it is a drawer that closes with Esc, Back and a tap outside.
- **Top bar** with the path to the current page and the search. The search opens with `Ctrl K` or `⌘ K`, covers records and pages, works with the arrows and says when it finds nothing.
- **Home** with the overall state, what needs attention and what happened last. Do not fill it with charts nobody asked for.
- **List** with search, filters, counts and a small icon beside each column title. The filters live in the address, so Back and a reload keep them. What needs attention comes first.
- **Record page** with the state, the recommended action and the details.
- **History and settings** only with what really works.
- Every page has its own address and title, an empty state, a loading state and a not-found page. After navigating, the focus goes to the page title.
- No item that leads nowhere. If something is not ready, leave it out and tell the user.
- The layout follows the space of the content with `@container`, because the menu takes part of the window.

## Grid and alignment

- Set the grid first: 12 columns on a computer and 4 on a phone, one maximum width, one gutter. Everything starts and ends on a column line.
- Edges that look aligned are aligned. Titles, fields, drawings and buttons in different sections share the same left and right lines.
- Text inside a panel starts on the same line as the page title. Only the edge of the panel goes past it.
- An icon beside a text of several lines is centered on the first line. What sits on the right edge is aligned by its end.
- All spacing comes from one scale based on 4 or 8. Things that belong together are closer than things that do not.
- Cells in the same row have the same height, and their texts sit on the same baseline. Numbers align with `tabular-nums`.
- Thin lines may show the grid when they help to organize it. They must meet exactly at the crossings.

## Hierarchy

- Decide the order first: what the person sees first, second and third. Squint at the screen: if everything weighs the same, there is no hierarchy.
- Build it with size and tone before color: strong text for what matters, softer text for the rest. Use at least three clear levels.
- Give the most important thing real size. A large jump, such as 56px next to 16px, works better than many similar sizes.
- Color marks one thing: the choice, the state or the result.

## Type

- Prefer a modern typeface with light weights. Large titles in weight 300, line height near 1.05 and slightly negative letter spacing.
- Text in weight 400; labels and buttons in 500. Avoid 700 and above unless the brand asks for it.
- Thin type needs size and contrast. Never use weight 300 in small text.

## Buttons and controls

- The main button looks like something that can be pressed: a light top edge, a thin outline and a soft shadow in layers, all in the same tone. No colored glow.
- Design every state: normal, hover, pressed, focus, sending and disabled. While sending, the button keeps its width.
- Controls can take the shape of the subject: a seat map to choose a seat, a dial for temperature, a ticket for a booking. This beats a generic list when it is also easier to understand.
- Nested corners are concentric: the inner radius is the outer radius minus the space between them.

## Drawings

- One recipe for all drawings on the screen: same perspective, line thickness, light direction and tones.
- Use a real construction, such as isometric projection computed in code. Do not place shapes by eye.
- The drawing explains or responds to something. If it is weak, remove it: no drawing is better than an odd one.

## Do not use

**Color and effects**

- Purple, blue or pink gradients by default, gradient text, glowing borders, blurry color blobs or colored shadows behind buttons.
- Glass effect, or dark background with neon, without a reason from the product.
- Shadow, border and background color together on the same container. Buttons are the exception.

**Layout**

- The template page: centered hero, two buttons, three equal cards, row of logos, row of statistics, testimonials.
- Everything inside a card, cards inside cards, or cards with a colored bar on the side.
- Everything centered, everything pill-shaped, or every section with the same size and rhythm.
- A screen split into two panels of different colors.

**Details**

- A pill badge with a small dot above the title, small all-caps labels over every heading, or `01 / 02 / 03` without a real sequence.
- Emoji as icons, an icon in a colored square above every heading, or icons that explain nothing.
- One word of the title in italics or another color for effect. A second phrase in a softer tone is fine when it carries less important information.
- Everything fading in, floating or growing on hover.
- Realistic images mixed with line illustrations.

**Text and content**

- Generic lines such as "Unlock your potential" or "All in one place", exclamation marks and decorative dashes.
- Invented testimonials, customers, numbers or logos. Mark sample data as sample.

## Prefer

- A solid background and thin borders. Use space and alignment to group things before adding a box.
- Clear hierarchy: one main action per area, and a real difference in size and weight between title and text.
- Left-aligned text, with lines under about 70 characters.
- Layout that follows the content: a list, a table or plain text is often better than cards.
- One memorable element taken from the subject. Keep the rest quiet.
- Direct text that says what happens: "Save address", not "Submit" or "Let's go!".
- Motion only to show cause and effect, short and easy to interrupt. Respect `prefers-reduced-motion`.

## Clear for everyone

- Assume the person is not technical. The screen explains itself, with words instead of acronyms.
- Body text of at least 16px. Labels, table titles and shortcuts may be smaller, never below 14px. Contrast of at least 4.5:1 for text, and 3:1 for large text, icons and field borders.
- A label always visible above the field. A placeholder is only an example, never the label.
- Touch targets of at least 44px, visible keyboard focus and no information given by color alone.
- An error says what happened and how to fix it, next to the field.
- Design the empty, loading, error and success states with the same care as the main one.
- It works from 360px wide to a large monitor, with long names and translated text.

## Before delivering

1. Look at the rendered screen, on a phone and on a computer. Reading the CSS is not enough. If you could not see it, say so.
2. Check the grid with numbers: read the left and right edges of the blocks in the browser and fix any that miss the line.
3. Swap the logo in your mind: if the screen could belong to any other company, change what is generic.
4. Compare it side by side with the reference. If it looks poorer, find out why and fix it before delivering.
5. Remove one decoration at a time. If nothing is lost, leave it out.
6. Measure the contrast; do not guess. `design/tokens.test.ts` blocks loose colors, missing or unused tokens and weak contrast, and `lint/styles.ts` blocks hidden focus and text below 14px. When you use a new pair of text and background, add it to the list there.
