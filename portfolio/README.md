# Mayank — portfolio

A static, single-page portfolio. There is no build step: open `index.html`, or serve the folder:

```bash
cd portfolio && python3 -m http.server 8000
```

Then visit http://localhost:8000.

## How it's put together

| File | What it holds |
| --- | --- |
| `index.html` | All the content, section by section |
| `css/style.css` | Design tokens at the top (colours, fonts, type scale), then one block per section |
| `js/main.js` | Smooth wheel scrolling and one animation loop that drives every section |
| `assets/img/` | Photos, the DigiMantra logo and the film-reel pictures |
| `assets/fonts/` | Self-hosted fonts and their licences (all SIL OFL) |

The type, spacing and scroll feel follow liminalrecruitment.com. Colours and the order of the folds follow the Figma file.

## The flow

1. **Cuboid hero.** MAYANK is written on the front face of a cuboid that is hollow through its long axis. A rope of many strings runs into one end and out of the other. On scroll the cuboid turns 90°, MAYANK tips up, and the tagline comes up from below. The cuboid itself stays in place.
2. **Journey.** The camera follows the rope to the right. Each chapter panel (mint, sand, teal, blue, lavender) opens behind the rope's head as it arrives, and its text and drawing fade in. The strings tangle where the rope crosses from one panel to the next. The rope's head rolls as it moves forward.
3. **The fall.** The rope frays out into black space. The last panel (DigiMantra) tips over and falls away.
4. **Case studies.** The section stays pinned while three case-study cards come up from below and stack on top of each other.
5. **Film reel.** The background fades to mint. Five photos sit on a negative film reel that rolls as you scroll, tilted to the left. Each frame develops from negative to colour as it reaches the front, and its caption rolls in beside it.
6. **Statement.** "My mind never switches off…" blurs in one word at a time.
7. **Concepts.** On black, three interaction-concept cards slide in one at a time as you scroll.
8. **Contact,** then a footer with MAYANK, which rotates into place the same way as the hero.

## Things to replace

- **Film reel photos:** replace `assets/img/reel/01.jpg` to `05.jpg` with your own pictures (3:2 landscape, about 1200×800). Photos 1 and 3 currently use your sticker and DigiMantra photos. Photos 2, 4 and 5 are labelled placeholders.
- **Film reel captions:** the five `.reel__cap` blocks in `index.html` ("Add a line about Photo one…").
- **Case studies:** the three `.case` cards. Each has a title, a short line, and a `href="#"` link to point at your case study.
- **Concept cards 2 and 3:** placeholders. Card 1 uses the Spotify floating-disc copy from the Figma.
- **Contact:** `your@email.com`, plus the LinkedIn, Dribbble, Behance and Résumé links (all `#` for now).

## Tuning

| What | Where |
| --- | --- |
| Cuboid face width | `--cw` on `.cuboid-scene` in `style.css` |
| Panel width | `--pw` in the tokens at the top of `style.css` |
| Space kept clear around the rope | `--rope-gap` in the tokens |
| When the cuboid turns, when the pan starts, how long each case card takes | `M.rot0`, `M.rot1`, `M.pan0`, `M.cardSpan` in `story.measure` in `main.js` |
| How far the rope's head leads the camera | `lead` in `story.measure` |
| Number of strings in the rope | `N` at the top of `createRope` |
| How loopy the tangles are | `zones` in `story.measure` (`a` is the loop size, `l` the length) |
| Rope colours | `LIGHT` and `INK` in `createRope` |
| Scroll length of the reel and concepts | `height` on `html.motion .reel` and `html.motion .concepts` |
| Smooth-scroll weight | `approach(current, target, 0.1, …)` in the `smooth` module (smaller is floatier) |

Smooth wheel scrolling is turned off on touch devices, which keep their own native scrolling.

## Fonts

| Role | Font | Why |
| --- | --- | --- |
| MAYANK | Anton | Closest free match to the condensed lettering in the Figma |
| Tagline | Instrument Serif | Matches the tagline serif in the Figma |
| Headlines and copy | Newsreader, and Newsreader Italic for emphasis | Free stand-in for liminal's Denton |
| Labels, chapter titles and small text | Libre Franklin (weights 100–900) | The sans that liminal itself uses |

If you hold a Denton licence, add its `@font-face` and put `"Denton"` first in `--font-serif`.

## Accessibility

- With *reduce motion* turned on, nothing moves with scroll. The hero faces stack flat, the journey becomes a grid of cards, the reel becomes a plain list, and the concept cards stack.
- The header uses a difference blend, so it stays readable over black, pastel and mint sections.
- The rope is decorative and hidden from screen readers. The cloned reel rows are hidden from screen readers too.
