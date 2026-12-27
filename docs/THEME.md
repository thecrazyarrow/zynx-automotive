# ZYNX theme: what is really there

Measured in a browser from the site as it stood on 26 December 2026 (commit `f306d53`), at 390 and 1440px wide.
The printers and materials sections were updated later the same day. Every new page uses what is on this page. If something is missing, propose it and ask; do not invent it.

The design in one line: a black canvas with a faint green engineering grid, warm cream text, dark green for lines and
structure, burnt gold only for what matters, and big tight headlines beside technical drawings.

## Colours

| Name | Value | Used for |
|---|---|---|
| `--bg` | `#0a0b0a` | page background; text on gold |
| `--surface` | `#101211` | inputs, the job sheet panel |
| `--line` | `#1c3a26` | hairlines: section dividers, header and footer borders, list rows |
| `--text` | `#f2eadc` | headings and main text |
| `--muted` | `#939c96` | secondary text |
| `--accent` | `#c9962e` | the one highlight: key words, buttons, notices, focus ring |
| `--green` | `#2f7a45` | drawing lines, status dot, wireframes. Not for new small text (step numbers use it only when 3D is off) |
| `--edge` | `#3a5a45` | borders of inputs, option buttons and panels (4 uses) |

Text contrast (WCAG AA needs 4.5 for normal text):

| Pair | Ratio |
|---|---|
| cream on black | 16.5 |
| gold on black, black on gold | 7.4 |
| muted on black / on surface | 7.0 / 6.7 |
| green on black | 3.7: large text and drawings only |
| input border on surface | 2.4: under the 3.0 asked of control outlines |

Burgundy exists only inside the 3D scene, as the colour of the part. It is not an interface colour.

**Missing, needs the owner's approval:** an error colour. Nothing in the theme means "this is wrong"; gold already means
"look here". Proposal: `--error: #f0787e`, a light tint of the part's burgundy, 7.2 on black and 6.9 on surface.
Used only for form errors and the payment-failed page, always with words, never colour alone.

## Fonts

| Font | Weights loaded | Used for |
|---|---|---|
| Space Grotesk (`--sans`) | 400, 500, 700 | everything |
| IBM Plex Mono (`--mono`) | 500 | labels, navigation, part codes, step numbers, footer, sheet headings |

Both are served from `public/assets/fonts/`, not from Google. Mono is for labels only, never for paragraphs. Space Grotesk has the ₹ sign and arrows; mono text borrows them from it. Capitals with wide spacing (0.12 to 0.2em) are for mono labels only.

## Type sizes (measured)

| Role | Taken from | 390px | 1440px | Weight | Letter spacing | Line height |
|---|---|---|---|---|---|---|
| Statement | `.why h2` | 40 | 115 | 700 | -0.035em | 0.98 |
| Page title, inner page | `.quote h1` | 46 | 104 | 700 | -0.035em | 0.98 |
| Page title, home | `.hero h1` | 45 | 95 | 700 | -0.035em | 0.98 |
| Giant list item | `.mats h3` | 42 | 96 | 700 | -0.04em | 1 |
| Closing call | `.soon h2` | 35 | 72 | 700 | -0.03em | 1.6 |
| Section title | `.section-title` | 29 | 48 | 700 | -0.02em | 1.1 |
| Quote text | `.story-text` | 27 | 43 | 500 | -0.025em | 1.16 |
| Form section title | `.quote legend` | 27 | 27 | 700 | -0.02em | 1.6 |
| Card title | `.rigs h3` | 17 | 19 | 700 | -0.01em | 1.25 |
| Lead paragraph | `.lead` | 17 | 20 | 400 | normal | 1.6 |
| Body | `body` | 16 | 16 | 400 | normal | 1.6 |
| Card text | `.rigs p` | 15.7 | 15.7 | 400 | normal | 1.45 |
| Mono label | `.eyebrow` | 12.5 | 12.5 | 400 | 0.2em, capitals | 1.6 |
| Mono small | `.foot`, `.sheet dt` | 12 | 12 | 400 | normal | 1.6 |

Text under 14px is always weight 500. Numbers people read closely use slashed zeros. Apostrophes and quotation marks are curly,
and opening quotation marks hang outside the text.

Headlines end with a full stop or question mark, and usually turn one short phrase gold.

## Spacing and layout

- Content width `--wrap` 1200px. Side margin `--gutter`: `clamp(16px, 4vw, 48px)`.
- `--side` lines the header and footer up with the page content. Use it for anything that spans the full width.
- Header height `--bar`: 80px; 70px at 640px and below; 56px on sideways phones.
- Section padding, top and bottom: `clamp(72px, 12vw, 160px)`, with a 1px `--line` divider above each section.
  56px on sideways phones.
- Gap under a section title: `clamp(28px, 4vw, 48px)`; 14 to 18px when a lead paragraph follows.
- Two-column gap: `clamp(24px, 5vw, 72px)` (home), `clamp(32px, 6vw, 88px)` (quote).
- Form gaps: 36px between fields (an error message fits in the gap, so nothing moves), 10px from label to input, 10px between option buttons.
- Background grid: 48px squares, green at 12%, fading out toward the edges. Fixed; does not scroll.

## Corners, borders, shadows

- Fully round (`--round`, 999px): buttons, including the header button. `--corner`, 8px: inputs, option buttons, notices. 4px: anything in keyboard focus. Square: panels.
- Borders are always 1px: `--line` for structure, `#3a5a45` for things you can use, `--accent` for notices and the header button.
- Shadows are tinted, never black: gold under the main button, green under panels and the menu, and the green glow on the status dot.
- No gradients on interface parts.

## Components

| Component | Class | What it looks like | States |
|---|---|---|---|
| Main button | `.btn` | solid gold, black 17.6px bold text, 17 x 32px padding, round | hover: cream. disabled: 50% |
| Outline button | `.scroll-cue` | mono capitals, cream text, `--line` border, round, 14 x 22px | hover: gold border and text |
| Header button | `.bar-cta` | mono capitals, gold text and border, round, 10 x 16px | hover and current page: solid gold |
| Text input | `.quote input` | `--surface`, `#3a5a45` border, 8px corners, 16.8px text, 15 x 16px padding | focus: gold border plus focus ring |
| Option button | `.picks` | like an input, 11 x 18px padding | hover: gold border. chosen: solid gold, black text |
| Error | `.wrong` | gold words under the field saying what to fix, gold border on the field | |
| Notice | `.not-open` | gold border and text, 8px corners, 16 x 20px | |
| Panel | `.sheet` | `--surface`, `#3a5a45` border, square corners, rows split by hairlines | |
| List row | `.mats li` | large name, muted text, gold mono notes, hairline below | |
| Card | `.rigs li` | line drawing on the open page, title, muted text; no box | |
| Status label | `.eyebrow` with `.dot` | green dot, muted mono capitals | |
| Focus ring | `:focus-visible` | 2px gold, 4px away; option buttons use cream, 3px away | |

There is no filled card and no photo style yet. Product cards should be built from the panel's surface and border and the
card's text sizes.

## Header, footer, logo

- Header: sticky, black at 86% with a 10px blur, `--line` border below. Logo left, links right. Under 640px only the
  gold button stays; the other links open from the Menu button (a panel in `--surface` with hairline rows).
- Footer: gold wave with the copyright line, and "Motorsport parts for everyone." 12px mono, muted, `--line` border above.
- Logo: drawn once per page as SVG shapes and reused. Full logo in the header (cream, 56px high; 46px on phones; 40px sideways), wave alone in the footer
  (16px, gold), the letters ZYNX as a green outline at the end of the home page, gold wave on black as the browser icon.
  Never redraw, stretch or recolour beyond these uses.

## Movement

- Colour changes on hover: `--quick`, 0.2s. Step text fading in and out: 0.4s. Page scrolling to a link is smooth. Nothing else on the interface moves.
- The 3D part moves only with the scroll position and stops when scrolling stops. This was an explicit request from the owner:
  no looping or timed animation.
- Without WebGL, line drawings replace the 3D part and draw themselves in once (2s).
- With reduced motion switched on: smooth scrolling and easing are off, the hero shows the finished part, and drawings appear
  complete. The process and 1 to 1000 scenes still follow the scroll.

## Breakpoints

| Width or shape | What changes |
|---|---|
| 900px and below | quote form in 1 column, job sheet hidden |
| 900px and below, upright | 3D part sits above the text. The same condition is written in `part.js` and must match |
| 760px and below | materials and story in 1 column |
| 640px and below | smaller header and logo, header links move into the menu, form pairs and printers in 1 column |
| upright, 700px tall or less | tighter hero and scale sections |
| sideways, 500px tall or less | 56px header, tighter everything |

## Traps when building new pages

1. **Every `<section>` gets 72 to 160px of padding and a top line**, nested ones too.
2. **Headings and paragraphs have no margins, and plain h1 to h3 have no theme size.** `.section-title` is the only reusable
   heading. Long text (policies, FAQ) needs its own spacing rules.
3. **Input styles work only inside `.quote`**, and there is no styling for dropdowns, number, search or password inputs.
   Move them to shared rules with the same look.
4. **Do not reuse `.steps`, `.scale`, `.num`, `.hero`, `.stage` or `.count`.** The 3D code and its styles own them: on the home page a
   reused `.steps` becomes 74% of the screen tall at 32% opacity.
5. **The 3D part is all or nothing.** It needs its hero, process and scale sections all on the page, and measures their text.
6. **Images have no base rule**, so a wide one is cut off at the screen edge.
7. **A drawer placed inside the header would be trapped by it**, because the header has a blur. Put it at the end of the page.
8. **Link styles and scripts with `asset()`**, which adds a code from the file's contents. Without it phones show old styles.
9. **A disabled button still turns cream on hover.**
10. The logo shapes must be on every page, or the logo is blank.
