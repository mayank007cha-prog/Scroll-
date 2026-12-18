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

1. **Hero.** Only the words are shown, written on the faces of an invisible cuboid. MAYANK sits on the front face. On scroll the cuboid turns, MAYANK tips up and away, and the tagline comes up from below. The cuboid itself stays in place.
2. **The rope comes in.** A rope of many thin strings enters from the left edge and passes behind the tagline. Where it passes behind the words it goes soft and out of focus. Once the rope is in, the words step back and get smaller.
3. **Journey.** The camera follows the rope to the right. It zooms in as the rope reaches the timeline, where the strings tangle, then zooms back out while the chapters form. Each chapter (mint, sand, teal, blue, lavender) assembles from small square particles that fly in from the top right and the bottom left as the rope passes. The words land once their colour is in. The rope's head rolls as it moves forward.
4. **The end of the rope.** The rope frays out in black space, then the chapters and the rope fade into the black together.
5. **Case studies.** Big cards, one after another, each rising into place as it scrolls in.
6. **Film reel.** The background fades to mint. Five photos sit on a negative film reel that rolls as you scroll, tilted to the left, with its top and bottom dissolving into the background. Each frame develops from negative to colour as it reaches the front, and its caption rolls in beside it.
7. **Statement.** "My mind never switches off…" blurs in one word at a time.
8. **Concepts.** On black, three interaction-concept cards slide in one at a time as you scroll.
9. **Contact,** then a footer with MAYANK, which rotates into place the same way as the hero.

On phones the rope's head runs just off screen through the journey, so each chapter has formed by the time it is centred. It comes back into view at the end to fray in the black.

## Things to replace

- **Film reel photos:** replace `assets/img/reel/01.jpg` to `05.jpg` with your own pictures (3:2 landscape, about 1200×800). Photos 1 and 3 currently use your sticker and DigiMantra photos. Photos 2, 4 and 5 are plain placeholders.
- **Film reel captions:** the five `.reel__cap` blocks in `index.html` ("Add a line about Photo one…").
- **Case studies:** the three `.case` cards. Each has a coloured cover (swap in an image), a title, a short line, and a `href="#"` link to point at your case study.
- **Concept cards 2 and 3:** placeholders. Card 1 uses the Spotify floating-disc copy from the Figma.
- **Contact:** `your@email.com`, plus the LinkedIn, Dribbble, Behance and Résumé links (all `#` for now).

## Tuning

| What | Where |
| --- | --- |
| Size of the hero words | `--cw` on `.cuboid-scene` in `style.css` |
| How far the words step back for the rope | `M.back` in `story.measure` in `main.js` |
| Panel width | `--pw` in the tokens at the top of `style.css` |
| Space kept clear around the rope | `--rope-gap` in the tokens |
| The black stretch before the first chapter | `left` on `html.motion .journey` (`130%`, or `150%` on phones) |
| When the cuboid turns and when the rope comes in | `M.rot0`, `M.rot1`, `M.e0` in `story.measure` |
| How fast the rope travels per scroll | `M.v` in `story.measure` |
| How close the camera zooms, and where | `M.zMax`, `M.z0`, `M.z1`, `M.z2` in `story.measure` |
| How the chapters assemble | `L` (flight), `J` (scatter) and `Yk` (lag away from the rope) in `story.measure`; particle size `cs` in the `cells.configure` call |
| Rope thickness | `t0` in the `rope.configure` call; number of strings is `N` in `createRope` |
| How loopy the tangles are | `zones` in `story.measure` (`a` is the loop size, `l` the length) |
| The out-of-focus glow behind the words | `SOFT` in `createRope` |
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

- With *reduce motion* turned on, nothing moves with scroll. The hero words stack flat, the journey becomes a grid of cards, the reel becomes a plain list, and the concept cards stack.
- The header uses a difference blend, so it stays readable over black, pastel and mint sections.
- The rope and the particle canvas are decorative and hidden from screen readers. The cloned reel rows are hidden from screen readers too.
